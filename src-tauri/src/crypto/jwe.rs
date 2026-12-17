// Compact JSON Web Encryption (RFC 7516 §§3.1, 5 and RFC 7518 §4.8).
// The exact received protected segment is the authenticated data.
use super::*;
use aes_gcm::{
    aead::{generic_array::GenericArray, AeadInPlace},
    Aes256Gcm, KeyInit,
};
use aes_kw::KwAes256;
use base64::engine::general_purpose::URL_SAFE_NO_PAD as URL;
use chacha20poly1305::{ChaCha20Poly1305, XChaCha20Poly1305};

const PBES: &str = "PBES2-HS512+A256KW";
const COUNT: u32 = 210000;
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Header {
    v: u8,
    alg: String,
    enc: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    p2s: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    p2c: Option<u32>,
}
fn unwrap_b64(value: &str) -> Result<Vec<u8>> {
    URL.decode(value).map_err(|_| INVALID)
}

fn wrapper(j: &Job, h: &Header) -> Result<KwAes256> {
    let salt = unwrap_b64(h.p2s.as_ref().ok_or(INVALID)?)?;
    if !(16..=64).contains(&salt.len()) || h.p2c != Some(COUNT) {
        return Err(INVALID);
    }
    let salt = [PBES.as_bytes(), &[0], salt.as_slice()].concat();
    let mut kek = Zeroizing::new([0u8; 32]);
    pbkdf2::pbkdf2_hmac::<sha2::Sha512>(j.password()?, &salt, COUNT, &mut kek[..]);
    <KwAes256 as aes_kw::KeyInit>::new_from_slice(&kek[..]).map_err(|_| INVALID)
}

fn crypt(j: &Job, key: &[u8], nonce: &[u8], aad: &[u8], buf: &mut Vec<u8>) -> Result<()> {
    if key.len() != 32 || nonce.len() != nonce_len(j)? {
        return Err(INVALID);
    }
    macro_rules! process {
        ($cipher:ty) => {{
            let c = <$cipher>::new_from_slice(key).map_err(|_| INVALID)?;
            let iv = GenericArray::from_slice(nonce);
            if j.action == "encrypt" {
                c.encrypt_in_place(iv, aad, buf)
            } else {
                c.decrypt_in_place(iv, aad, buf)
            }
        }};
    }
    match j.algorithm.as_str() {
        "A256GCM" => process!(Aes256Gcm),
        "C20P" => process!(ChaCha20Poly1305),
        "XC20P" => process!(XChaCha20Poly1305),
        _ => return Err(INVALID),
    }
    .map_err(|_| AUTH)
}
fn nonce_len(j: &Job) -> Result<usize> {
    match j.algorithm.as_str() {
        "A256GCM" | "C20P" => Ok(12),
        "XC20P" => Ok(24),
        _ => Err(INVALID),
    }
}

pub(super) fn seal(j: &Job, mut bytes: Zeroizing<Vec<u8>>) -> Result<String> {
    let mut h = Header {
        v: 1,
        alg: "dir".into(),
        enc: j.algorithm.clone(),
        p2s: None,
        p2c: None,
    };
    let (cek, wrapped) = if j.raw {
        (j.key()?, String::new())
    } else {
        h.alg = PBES.into();
        h.p2c = Some(COUNT);
        h.p2s = Some(URL.encode(*random::<16>()?));
        let cek = random::<32>()?;
        let mut wrapped = [0u8; 40];
        wrapper(j, &h)?
            .wrap_key(&cek[..], &mut wrapped)
            .map_err(|_| INVALID)?;
        (cek, URL.encode(wrapped))
    };
    let protected = URL.encode(serde_json::to_vec(&h).map_err(|_| INVALID)?);
    let random = random::<24>()?;
    let nonce = &random[..nonce_len(j)?];
    // Reserve tag room before reading plaintext in the caller.
    crypt(j, &cek[..], nonce, protected.as_bytes(), &mut bytes)?;
    let (cipher, tag) = bytes.split_at(bytes.len() - 16);
    let compact = [
        protected,
        wrapped,
        URL.encode(nonce),
        URL.encode(cipher),
        URL.encode(tag),
    ]
    .join(".");
    encode(compact.as_bytes(), &j.format)
}

pub(super) fn open(j: &Job, encoded: &str) -> Result<Zeroizing<Vec<u8>>> {
    let compact = decode(encoded.trim(), &j.format)?;
    let mut parts = std::str::from_utf8(&compact)
        .map_err(|_| INVALID)?
        .split('.');
    let mut next = || parts.next().ok_or(INVALID);
    let (head, wrapped, iv, data, tag) = (next()?, next()?, next()?, next()?, next()?);
    if parts.next().is_some()
        || head.len() > 512
        || wrapped.len() > 64
        || iv.len() > 32
        || tag.len() != 22
    {
        return Err(INVALID);
    }
    let h: Header = serde_json::from_slice(&unwrap_b64(head)?).map_err(|_| INVALID)?;
    let nonce = unwrap_b64(iv)?;
    let tag = unwrap_b64(tag)?;
    if h.v != 1 || h.enc != j.algorithm || nonce.len() != nonce_len(j)? || tag.len() != 16 {
        return Err(INVALID);
    }
    let cek = if j.raw {
        if h.alg != "dir" || !wrapped.is_empty() || h.p2c.is_some() || h.p2s.is_some() {
            return Err(INVALID);
        }
        j.key()?
    } else {
        if h.alg != PBES || wrapped.len() != 54 {
            return Err(INVALID);
        }
        let wrapped = unwrap_b64(wrapped)?;
        let mut cek = Zeroizing::new([0u8; 32]);
        wrapper(j, &h)?
            .unwrap_key(&wrapped, &mut cek[..])
            .map_err(|_| AUTH)?;
        cek
    };
    let mut bytes = Zeroizing::new(unwrap_b64(data)?);
    bytes.extend_from_slice(&tag);
    crypt(j, &cek[..], &nonce, head.as_bytes(), &mut bytes)?;
    Ok(bytes)
}

#[test]
fn authenticated_encryption_vectors() {
    // NIST GCM, 256-bit key, empty payload and AAD.
    let mut j = Job::default();
    j.action = "encrypt".into();
    j.algorithm = "A256GCM".into();
    let mut data = Vec::new();
    crypt(&j, &[0; 32], &[0; 12], &[], &mut data).unwrap();
    assert_eq!(
        encode(&data, "Hex").unwrap(),
        "530f8afbc74536b9a963b4f1c4cb738b"
    );

    // RFC 8439 §2.8.2 and draft-arciszewski-xchacha-03 A.1.
    let key: Vec<_> = (128..=159).collect();
    let aad = decode("50515253c0c1c2c3c4c5c6c7", "Hex").unwrap();
    for (alg, nonce, sealed) in [
("C20P","070000004041424344454647","d31a8d34648e60db7b86afbc53ef7ec2a4aded51296e08fea9e2b5a736ee62d63dbea45e8ca9671282fafb69da92728b1a71de0a9e060b2905d6a5b67ecd3b3692ddbd7f2d778b8c9803aee328091b58fab324e4fad675945585808b4831d7bc3ff4def08e4b7a9de576d26586cec64b61161ae10b594f09e26a7e902ecbd0600691"),
("XC20P","404142434445464748494a4b4c4d4e4f5051525354555657","bd6d179d3e83d43b9576579493c0e939572a1700252bfaccbed2902c21396cbb731c7f1b0b4aa6440bf3a82f4eda7e39ae64c6708c54c216cb96b72e1213b4522f8c9ba40db5d945b11b69b982c1bb9e3f3fac2bc369488f76b2383565d3fff921f9664c97637da9768812f615c68b13b52ec0875924c1c7987947deafd8780acf49"),
    ] {
        j.algorithm = alg.into();
        let mut data = b"Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.".to_vec();
        crypt(&j, &key, &decode(nonce, "Hex").unwrap(), &aad, &mut data).unwrap();
        assert_eq!(encode(&data, "Hex").unwrap(), sealed);
    }
}
