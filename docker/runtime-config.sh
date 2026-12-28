#!/bin/sh
# Writes the runtime config the web app reads at start (served as /assets/config.json)
# from API_URL. The value is checked against a strict character set first, so it can be
# placed in the JSON string as is. An invalid value stops the container.
set -eu

fail() {
    echo "$0: API_URL must be an http:// or https:// URL made of letters, digits and . - _ ~ : / (for example http://localhost:3000)" >&2
    exit 1
}

url="${API_URL:-http://localhost:3000}"

case "$url" in
    http://?* | https://?*) ;;
    *) fail ;;
esac

case "$url" in
    *[!A-Za-z0-9._~:/-]*) fail ;;
esac

while [ "${url%/}" != "$url" ]; do
    url="${url%/}"
done

host_part="${url#*://}"
case "$host_part" in
    "" | :* | /*) fail ;;
esac

mkdir -p /tmp/runtime-config
printf '{"apiUrl":"%s"}\n' "$url" > /tmp/runtime-config/config.json
echo "$0: API_URL is $url"
