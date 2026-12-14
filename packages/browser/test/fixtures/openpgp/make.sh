#!/bin/sh
# Makes the OpenPGP test keys and signatures in this folder with GnuPG (test/openpgp.test.cjs uses them).
# Run it again only to change the fixtures: sh make.sh
set -eu
here=$(cd "$(dirname "$0")" && pwd)
export GNUPGHOME=$(mktemp -d)
trap 'rm -rf "$GNUPGHOME"' EXIT
g() { gpg --batch --yes --quiet --pinentry-mode loopback --passphrase '' "$@"; }
fpr() { gpg --batch --with-colons --list-keys "$1" | awk -F: '/^fpr/ { print $10; exit }'; }
sub() { gpg --batch --with-colons --list-keys "$1" | awk -F: '/^fpr/ { n++ } /^fpr/ && n == 2 { print $10; exit }'; }

printf 'tor-expert-bundle test data\n' > "$here/data.bin"

# RSA: a certification-only primary key and a signing subkey, as the Tor Browser developers' key.
g --quick-gen-key 'Test RSA <rsa@example.org>' rsa3072 cert never
R=$(fpr rsa@example.org)
g --quick-add-key "$R" rsa2048 sign never
g --armor --local-user "$(sub rsa@example.org)!" --detach-sign --output "$here/data.rsa.asc" "$here/data.bin"
g --export "$R" > "$here/key.rsa.pgp"
g --armor --export "$R" > "$here/key.rsa.asc"
# The same subkey with SHA-1, which the verifier must refuse.
g --armor --digest-algo SHA1 --local-user "$(sub rsa@example.org)!" --detach-sign --output "$here/data.sha1.asc" "$here/data.bin"

# Ed25519 (EdDSA): the same shape.
g --quick-gen-key 'Test Ed <ed@example.org>' ed25519 cert never
E=$(fpr ed@example.org)
g --quick-add-key "$E" ed25519 sign never
g --armor --local-user "$(sub ed@example.org)!" --detach-sign --output "$here/data.ed.asc" "$here/data.bin"
g --export "$E" > "$here/key.ed.pgp"

# A key whose signing subkey was revoked after it signed.
g --quick-gen-key 'Test Revoked <revoked@example.org>' rsa2048 cert never
V=$(fpr revoked@example.org)
g --quick-add-key "$V" rsa2048 sign never
g --armor --local-user "$(sub revoked@example.org)!" --detach-sign --output "$here/data.revoked.asc" "$here/data.bin"
printf 'key 1\nrevkey\ny\n0\n\ny\nsave\n' | gpg --batch --pinentry-mode loopback --passphrase '' --command-fd 0 --status-fd 2 --edit-key "$V" 2>/dev/null
g --export "$V" > "$here/key.revoked.pgp"

# A key that expired in 2020: made and used in the past.
g --faked-system-time 20200101T000000 --quick-gen-key 'Test Expired <expired@example.org>' rsa2048 cert 2d
X=$(fpr expired@example.org)
g --faked-system-time 20200101T000100 --quick-add-key "$X" rsa2048 sign 2d
g --faked-system-time 20200101T000200 --armor --local-user "$(sub expired@example.org)!" --detach-sign --output "$here/data.expired.asc" "$here/data.bin"
g --export "$X" > "$here/key.expired.pgp"

# A tiny stand-in for the Tor Expert Bundle, signed by the RSA key's subkey, for test/tor.test.cjs.
work=$(mktemp -d)
mkdir -p "$work/tor" "$work/data"
printf '#!/bin/sh\necho tor\n' > "$work/tor/tor"
chmod 755 "$work/tor/tor"
printf 'geoip\n' > "$work/data/geoip"
tar --sort=name --owner=0 --group=0 --numeric-owner --mtime=2026-01-01 -C "$work" -cf - tor data | gzip -n > "$here/bundle.tar.gz"
rm -rf "$work"
g --armor --local-user "$(sub rsa@example.org)!" --detach-sign --output "$here/bundle.tar.gz.asc" "$here/bundle.tar.gz"

printf '%s\n' "rsa $R" "ed $E" "revoked $V" "expired $X" > "$here/fingerprints.txt"
