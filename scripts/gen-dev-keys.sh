#!/usr/bin/env sh
set -eu

mkdir -p scripts/keys
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 \
  -out scripts/keys/jwt-private.pem
openssl pkey -in scripts/keys/jwt-private.pem -pubout \
  -out scripts/keys/jwt-public.pem
