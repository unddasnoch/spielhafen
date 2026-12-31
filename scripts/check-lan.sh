#!/bin/bash
# Run inside a disposable Debian bookworm build container from backend/.
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
k=$(ls /lib/modules | grep cloud-amd64 | tail -1)
mkdir -p "$tmp/root"/{bin,dev,sys,proc,tmp}
cp /bin/busybox "$tmp/root/bin/"
CGO_ENABLED=0 go test -c -o "$tmp/root/test" ./internal/network
cd "$tmp/root"
cat >init <<'EOF'
#!/bin/busybox sh
export PATH=/bin
/bin/busybox --install -s /bin
mount -t proc proc /proc
mount -t sysfs sys /sys
mount -t devtmpfs dev /dev
EOF
for m in virtio_pci virtio_net; do
  modprobe -S "$k" --show-depends "$m" | awk '/^insmod/{print $2}'
done | awk '!seen[$0]++' | while read -r file; do
  cp "$file" .
  echo "insmod /$(basename "$file")" >>init
done
cat >>init <<'EOF'
ip link set lo up
ip link set eth0 up
ip addr add 192.168.97.$NODE/24 dev eth0
SH_LAN_ROLE=$ROLE /test -test.run=^TestVirtualLAN$ -test.v && echo LAN_OK
poweroff -f
EOF
chmod +x init
find . -print0 | cpio --null -o -H newc >../initrd
vm(){
  timeout 110 qemu-system-x86_64 -accel tcg -cpu max -m 256 -no-reboot -nodefaults -display none -serial stdio \
    -kernel "/boot/vmlinuz-$k" -initrd ../initrd -append "console=ttyS0 quiet panic=1 NODE=$1 ROLE=$2" \
    -netdev "socket,id=lan,udp=127.0.0.1:4100$3,localaddr=127.0.0.1:4100$1" \
    -device "virtio-net-pci,netdev=lan,mac=52:54:00:12:34:0$1" >"../$2.log" 2>&1
}
vm 1 server 2 & first=$!
vm 2 peer 1 & second=$!
wait "$first" || true
wait "$second" || true
tail -n 15 ../{server,peer}.log
grep -q '^LAN_OK' ../server.log
grep -q '^LAN_OK' ../peer.log
