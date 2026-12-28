#!/bin/sh
# Writes the runtime config the web app reads at start (served as /assets/config.json)
# from API_URL. The value is checked against a strict character set first, so it can be
# placed in the JSON string as is. An invalid value stops the container.
set -eu

fail() {
    echo "$0: API_URL must be an http:// or https:// URL made of letters, digits and . - _ ~ : /, with an optional port of 1 to 5 digits up to 65535 (for example http://localhost:3000)" >&2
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

# Host and optional port: the host can't be empty, and a port must be digits only
# (which also rules out a second ":") and at most 65535.
hostport="${host_part%%/*}"
case "$hostport" in
    *:*)
        host="${hostport%%:*}"
        port="${hostport#*:}"
        [ -n "$host" ] || fail
        case "$port" in
            "" | *[!0-9]*) fail ;;
        esac
        [ "${#port}" -le 5 ] && [ "$port" -le 65535 ] || fail
        ;;
esac

mkdir -p /tmp/runtime-config
printf '{"apiUrl":"%s"}\n' "$url" > /tmp/runtime-config/config.json
echo "$0: API_URL is $url"
