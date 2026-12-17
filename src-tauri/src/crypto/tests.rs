use super::*;
use std::{fs, fs::File, path::Path};
fn job(action: &str, alg: &str) -> Job {
    let mut j = Job::default();
    j.action = action.into();
    j.algorithm = alg.into();
    j.format = "Hex".into();
    j.key_format = "Hex".into();
    j.memory = 19456;
    j.passes = 2;
    j.cost = 10;
    j.rounds = 600000;
    j.length = 32;
    j.secret = "public fixture".into();
    j
}
#[test]
fn reference_password_hashes_and_limits() {
    // Argon2 reference suite, v=19, m=2^16. bcrypt upstream fixed-salt vector.
    let mut j = job("verify", "Argon2id");
    j.secret = "password".into();
    j.encoded =
        "$argon2id$v=19$m=65536,t=2,p=1$c29tZXNhbHQ$CTFhFdXPJO1aFaMaO6Mm5c8y7cJHAph8ArZWb2GRPPc"
            .into();
    assert!(run(&j).is_ok());
    j.encoded = j.encoded.replace("65536", "4294967295");
    assert!(run(&j).is_err());
    j.algorithm = "bcrypt".into();
    j.secret = "My S3cre7 P@55w0rd!".into();
    j.encoded = "$2b$05$HlFShUxTu4ZHHfOLJwfmCeDj/kuKFKboanXtDJXxCC7aIPTUgxNDe".into();
    assert!(run(&j).is_ok());
    j.encoded = j.encoded.replace("$05", "$31");
    assert!(run(&j).is_err());
    j.encoded = "💡".repeat(15);
    assert!(run(&j).is_err());
    j.action = "hash".into();
    j.secret = "🌍".repeat(18);
    assert!(run(&j).is_ok());
    j.secret.push('a');
    assert!(run(&j).is_err());
    j.secret.clear();
    assert!(run(&j).is_err());
}
#[test]
fn salts_are_random_and_passwords_are_checked() {
    for alg in ["Argon2id", "bcrypt"] {
        let mut j = job("hash", alg);
        j.secret = "test-🔒".into();
        j.encoded = run(&j).unwrap().output.clone();
        assert_ne!(j.encoded, run(&j).unwrap().output);
        j.action = "verify".into();
        assert!(run(&j).is_ok());
        j.secret.push('x');
        assert!(run(&j).is_err());
    }
}
#[test]
fn kdf_matches_python_hashlib_and_rejects_resource_abuse() {
    let mut j = job("derive", "PBKDF2-SHA256");
    j.salt = "00".repeat(16);
    assert_eq!(
        run(&j).unwrap().output,
        "f896299a0ba500922a73c91efedf28a0d5f32c4b3c017ee5a3ca4a60f6b9c040"
    );
    j.algorithm = "PBKDF2-SHA512".into();
    j.rounds = 210000;
    assert_eq!(
        run(&j).unwrap().output,
        "8d745476e3779cbad33eb0f900af950c893c7d18e3d4406d0545969742c6b341"
    );
    j.rounds = u32::MAX;
    assert!(run(&j).is_err());
    j.algorithm = "Argon2id".into();
    assert_eq!(run(&j).unwrap().output.len(), 64);
    j.length = 65;
    assert!(run(&j).is_err());
    j.length = 32;
    j.memory = u32::MAX;
    assert!(run(&j).is_err());
    j.memory = 65536;
    j.salt = "00".into();
    assert!(run(&j).is_err());
}
#[test]
fn rfc8032_empty_message_and_invalid_public_key() {
    let mut j = job("sign", "Ed25519");
    j.secret = "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60".into();
    let signed = run(&j).unwrap();
    assert_eq!(
        signed.public,
        "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a"
    );
    assert_eq!(signed.output,"e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b");
    j.action = "check".into();
    j.public = signed.public.clone();
    j.encoded = signed.output.clone();
    assert!(run(&j).is_ok());
    j.input = "x".into();
    assert!(run(&j).is_err());
    j.input.clear();
    j.public = "00".repeat(32);
    assert!(run(&j).is_err());
    j.public.clear();
    assert!(run(&j).is_err());
}
#[test]
fn jose_compact_interop() {
    // Generated with the independent jose CompactEncrypt implementation.
    let mut j = job("decrypt", "A256GCM");
    j.format = "JWE".into();
    j.input="eyJhbGciOiJQQkVTMi1IUzUxMitBMjU2S1ciLCJlbmMiOiJBMjU2R0NNIiwidiI6MSwicDJjIjoyMTAwMDAsInAycyI6IkJ3Y0hCd2NIQndjSEJ3Y0hCd2NIQncifQ.FFb-nP2eWPJ3IxwspfG9YbFJ40FcuSQzE7wHQL8tWmXbw1V8fYswlA.UsrW5zxxNtRJkLAC.AxtcjeAQ1XkOMXE.rEi-1lmicxbVv-7pNcKr_A".into();
    assert_eq!(run(&j).unwrap().output, "interop ☕");
    j.secret.push('!');
    assert!(matches!(run(&j), Err(AUTH)));
    j.raw = true;
    j.secret = "00".repeat(32);
    j.input="eyJhbGciOiJkaXIiLCJlbmMiOiJBMjU2R0NNIiwidiI6MX0..phzc9i2kOlB1Re-Y.DQae1cttrSqjnLI.WhFazowYNcDKJ6PzU1a7wQ".into();
    assert_eq!(run(&j).unwrap().output, "interop ☕");
    for s in ["", "....", "{bad}", "YWJj....", "💡"] {
        j.input = s.into();
        assert!(run(&j).is_err())
    }
}
#[test]
fn authenticated_round_trips_tamper_and_distinct_ivs() {
    for alg in ["A256GCM", "C20P", "XC20P"] {
        let mut j = job("encrypt", alg);
        j.raw = true;
        assert!(run(&j).is_err());
        j.secret = "aa".repeat(32);
        for format in ["Base64", "Hex", "JWE"] {
            j.format = format.into();
            for message in ["", "Hello 世界 🌞"] {
                j.action = "encrypt".into();
                j.input = message.into();
                let sealed = run(&j).unwrap().output.clone();
                assert_ne!(sealed, run(&j).unwrap().output);
                j.action = "decrypt".into();
                j.input = sealed;
                assert_eq!(run(&j).unwrap().output, message);
                let mut token = decode(&j.input, format).unwrap();
                let i = token.len() - 10;
                token[i] = if token[i] == b'A' { b'B' } else { b'A' };
                j.input = encode(&token, format).unwrap();
                assert!(run(&j).is_err())
            }
        }
    }
}
fn file(j: &Job, src: &Path, dst: &Path) -> Result<Reply> {
    files::process(j, File::open(src).unwrap(), Some(dst), |_| Ok(()))
}
#[test]
fn binary_files_large_streams_and_cleanup() {
    let dir = tempfile::tempdir().unwrap();
    let p = |name: &str| dir.path().join(name);
    let source = p("input");
    let out = p("sealed");
    let plain = p("plain");
    for alg in ["A256GCM", "C20P", "XC20P"] {
        for stream in [false, true] {
            let mut j = job("encrypt", alg);
            j.raw = true;
            j.secret = "0f".repeat(32);
            j.file = true;
            j.stream = stream;
            fs::write(
                &source,
                vec![0xff; if stream { 9 * 1024 * 1024 + 1 } else { 257 }],
            )
            .unwrap();
            file(&j, &source, &out).unwrap();
            assert!(file(&j, &source, &out).is_err());
            j.action = "decrypt".into();
            file(&j, &out, &plain).unwrap();
            assert_eq!(fs::read(&source).unwrap(), fs::read(&plain).unwrap());
            fs::remove_file(&plain).unwrap();
            let f = fs::OpenOptions::new().write(true).open(&out).unwrap();
            f.set_len(f.metadata().unwrap().len() - 1).unwrap();
            drop(f);
            assert!(file(&j, &out, &plain).is_err());
            assert!(!plain.exists());
            fs::remove_file(&out).unwrap();
            j.action = "encrypt".into();
            let stopped = files::process(&j, File::open(&source).unwrap(), Some(&out), |n| {
                if n > 0 {
                    Err(CANCELLED)
                } else {
                    Ok(())
                }
            });
            assert!(matches!(stopped, Err(CANCELLED)));
            assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 1);
        }
    }
}
#[test]
fn signatures_on_files_and_streamed_prehash() {
    let dir = tempfile::tempdir().unwrap();
    let src = dir.path().join("input");
    for mode in ["Ed25519", "Ed25519ph"] {
        let mut j = job("pair", mode);
        let keys = run(&j).unwrap();
        j.action = "sign".into();
        j.file = true;
        j.secret = keys.private.clone();
        fs::write(&src, "Unicode: 試").unwrap();
        j.encoded = file(&j, &src, &src).unwrap().output.clone();
        j.secret.clear();
        j.action = "check".into();
        j.public = keys.public.clone();
        file(&j, &src, &src).unwrap();
        fs::write(&src, "Modified").unwrap();
        assert!(file(&j, &src, &src).is_err());
    }
}
#[test]
fn only_one_job_and_cancellation_retains_slot_until_drop() {
    let permit = Permit::acquire(2).unwrap();
    assert!(Permit::acquire(3).is_err());
    cancel_crypto(3);
    assert!(permit.check().is_ok());
    cancel_crypto(2);
    assert_eq!(permit.check(), Err(CANCELLED));
    assert!(Permit::acquire(4).is_err());
    drop(permit);
    assert!(Permit::acquire(4).is_ok());
}

#[test]
fn stream_python_fixture() {
    // crypt-io 1.12.0 STREAM_V2_AES_SHORT, produced independently in Python.
    let fixture = concat!(
        "894352595054494f02011000000000000000000000000000b0b1b2b3b4b5b6b7",
        "b8b9babbbcbdbebfc0c1c2c3c4c5c6c7c8c9cacbcccdcecf43231aa6eb26651f",
        "fdaf123b55a26dc547048efa5538c7f1af1797e10f4e8e545ee4f5745de1bf0a",
        "6c3619c3f357a177bacaaf82e8d0c7",
    );
    let mut j = job("decrypt", "A256GCM");
    j.file = true;
    j.stream = true;
    j.raw = true;
    j.secret = encode(&(0..32).collect::<Vec<u8>>(), "Hex").unwrap();
    let dir = tempfile::tempdir().unwrap();
    let src = dir.path().join("fixture");
    let dst = dir.path().join("result");
    fs::write(&src, &*decode(fixture, "Hex").unwrap()).unwrap();
    file(&j, &src, &dst).unwrap();
    assert_eq!(
        fs::read(dst).unwrap(),
        b"crypt-io stream format v2 frozen vector"
    );
}
