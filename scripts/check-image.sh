#!/bin/sh
# Starts a Wrenchlog image on an empty data folder, as a first start would, and
# checks that it answers: the health check, and the first-start page.
# Usage: scripts/check-image.sh <image>
set -eu
image="$1"
name="wrenchlog-check-$$"
port=3999

cleanup() {
	docker logs "$name" 2>&1 | sed 's/^/  container: /' || true
	docker rm -f "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker run -d --name "$name" -p "127.0.0.1:$port:3000" --tmpfs /data:uid=99,gid=100 "$image" >/dev/null

for _ in $(seq 1 60); do
	if curl -fsS "http://127.0.0.1:$port/healthz" 2>/dev/null | grep -q '"status":"ok"'; then
		location=$(curl -s -o /dev/null -w '%{redirect_url}' "http://127.0.0.1:$port/")
		case "$location" in
		*/setup) ;;
		*)
			echo "Expected a redirect to the first-start page, got: $location"
			exit 1
			;;
		esac
		docker logs "$name" 2>&1 | grep -q 'setup code' || {
			echo 'The first-start setup code is missing from the log'
			exit 1
		}
		echo 'The image starts and answers.'
		exit 0
	fi
	if [ "$(docker inspect -f '{{.State.Running}}' "$name")" != true ]; then
		echo 'The container stopped.'
		exit 1
	fi
	sleep 1
done
echo 'No answer from the health check after 60 seconds.'
exit 1
