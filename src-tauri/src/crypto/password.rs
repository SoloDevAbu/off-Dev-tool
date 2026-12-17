use super::*;
use argon2::{
    password_hash::{phc::PasswordHash, PasswordHasher, PasswordVerifier},
    Algorithm, Argon2, Params, Version,
};
use sha2::{Sha256, Sha512};

fn argon(memory: u32, passes: u32, lanes: u32, len: usize) -> Result<Argon2<'static>> {
    if !(19456..=131072).contains(&memory)
        || !(2..=6).contains(&passes)
        || !(1..=4).contains(&lanes)
        || !(16..=64).contains(&len)
    {
        return Err("Argon2id requires 19–128 MiB, 2–6 passes, 1–4 lanes and 16–64 bytes.");
    }
    let params = Params::new(memory, passes, lanes, Some(len)).map_err(|_| INVALID)?;
    Ok(Argon2::new(Algorithm::Argon2id, Version::V0x13, params))
}

pub(super) fn password(j: &Job) -> Result<Reply> {
    let pw = j.password()?;
    let hash = j.encoded.trim();
    let verify = j.action == "verify";
    if verify && (hash.len() > 512 || !hash.is_ascii()) {
        return Err(INVALID);
    }
    match j.algorithm.as_str() {
        "Argon2id" if verify => {
            let phc = PasswordHash::new(hash).map_err(|_| INVALID)?;
            if phc.algorithm.as_str() != "argon2id"
                || phc.version != Some(19)
                || phc.params.iter().count() != 3
                || phc.salt.is_none()
            {
                return Err(INVALID);
            }
            // The verifier takes costs from untrusted input, never from form defaults.
            let cost = |name: &'static str| phc.params.get_decimal(name).ok_or(INVALID);
            let alg = argon(
                cost("m")?,
                cost("t")?,
                cost("p")?,
                phc.hash.as_ref().ok_or(INVALID)?.len(),
            )?;
            verified(alg.verify_password(pw, &phc).is_ok())
        }
        "Argon2id" => {
            let salt = random::<16>()?;
            let hash = argon(j.memory, j.passes, 1, 32)?
                .hash_password_with_salt(pw, &*salt)
                .map_err(|_| INVALID)?;
            Ok(Reply::new("Argon2id · Password hash", hash.to_string()))
        }
        "bcrypt" => {
            // Enforce the byte limit before both calls. At exactly 72 bytes the
            // bcrypt input has no trailing terminator. No user byte is dropped.
            if pw.len() > 72 || pw.contains(&0) {
                return Err("bcrypt accepts up to 72 UTF-8 bytes and no NUL. Use Argon2id.");
            }
            if verify {
                let parts = hash.parse::<bcrypt::HashParts>().map_err(|_| INVALID)?;
                if hash.len() != 60
                    || !(4..=14).contains(&parts.get_cost())
                    || !matches!(hash.get(..4), Some("$2a$" | "$2b$" | "$2y$"))
                {
                    return Err(INVALID);
                }
                verified(bcrypt::verify(pw, hash).map_err(|_| INVALID)?)
            } else {
                if !(10..=14).contains(&j.cost) {
                    return Err("Choose a bcrypt cost from 10 to 14.");
                }
                let hash =
                    bcrypt::hash_with_salt(pw, j.cost, *random::<16>()?).map_err(|_| INVALID)?;
                Ok(Reply::new(
                    "bcrypt · Legacy compatibility",
                    hash.format_for_version(bcrypt::Version::TwoB),
                ))
            }
        }
        _ => Err(INVALID),
    }
}

pub(super) fn derive(j: &Job) -> Result<Reply> {
    let pw = j.password()?;
    if !(16..=64).contains(&j.length) {
        return Err("Choose an output length from 16 to 64 bytes.");
    }
    let salt = if j.salt.is_empty() {
        random::<16>()?.to_vec()
    } else {
        decode(&j.salt, "Hex")?.to_vec()
    };
    if !(16..=64).contains(&salt.len()) {
        return Err("Use a 16–64 byte salt encoded as hex.");
    }
    let mut bytes = Zeroizing::new(vec![0u8; j.length]);
    match j.algorithm.as_str() {
        "Argon2id" => argon(j.memory, j.passes, 1, j.length)?
            .hash_password_into(pw, &salt, &mut bytes)
            .map_err(|_| INVALID)?,
        "PBKDF2-SHA256" if (600000..=2000000).contains(&j.rounds) => {
            pbkdf2::pbkdf2_hmac::<Sha256>(pw, &salt, j.rounds, &mut bytes)
        }
        "PBKDF2-SHA512" if (210000..=2000000).contains(&j.rounds) => {
            pbkdf2::pbkdf2_hmac::<Sha512>(pw, &salt, j.rounds, &mut bytes)
        }
        _ => {
            return Err(
                "Use 600,000–2,000,000 iterations for SHA-256 or 210,000–2,000,000 for SHA-512.",
            )
        }
    }
    let mut reply = Reply::new("Key derived", encode(&bytes, &j.format)?);
    reply.salt = base16ct::lower::encode_string(&salt);
    Ok(reply)
}
