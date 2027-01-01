package main

import (
	"errors"
	"net"
	"os"
	"strconv"
	"syscall"
)

// Host networking is required. Ask the kernel for the selected source
// address without sending a packet or contacting a discovery service.
func unraid() error {
	invalid := errors.New("check_unraid_private_network_socket_or_appdata")
	if os.Geteuid() != 0 || len(os.Args) != 1 {
		return invalid
	}
	table, err := os.ReadFile("/proc/self/mountinfo")
	if err != nil {
		return invalid
	}
	conn, err := net.DialUDP("udp4", nil, &net.UDPAddr{IP: net.IPv4(192, 0, 2, 1), Port: 9})
	if err != nil {
		return invalid
	}
	ip := conn.LocalAddr().(*net.UDPAddr).IP
	conn.Close()
	port := os.Getenv("PANEL_PORT")
	n, err := strconv.Atoi(port)
	if err != nil || n < 1024 || n > 65535 || strconv.Itoa(n) != port || !ip.IsPrivate() {
		return invalid
	}
	origin := "https://" + net.JoinHostPort(ip.String(), port)
	if provisionProblem("amd64", origin, string(table)) != "" {
		return invalid
	}
	sock, err := os.Lstat("/var/run/docker.sock")
	if err != nil || sock.Mode()&os.ModeSocket == 0 {
		return invalid
	}
	gid := sock.Sys().(*syscall.Stat_t).Gid
	for _, path := range []string{"/data", "/keys"} {
		info, err := os.Lstat(path)
		if err != nil || !info.IsDir() {
			return invalid
		}
		st := info.Sys().(*syscall.Stat_t)
		if st.Uid == 1000 && st.Gid == 1000 && info.Mode().Perm() == 0700 {
			continue
		}
		entries, err := os.ReadDir(path)
		if err != nil || len(entries) != 0 {
			return invalid
		}
		if os.Chmod(path, 0700) != nil || os.Chown(path, 1000, 1000) != nil {
			return invalid
		}
	}
	for key, value := range map[string]string{"PANEL_HOST": ip.String(), "GAME_LAN_IP": ip.String(), "PANEL_ORIGIN": origin, "PANEL_PREVIEW": "1", "PANEL_UNRAID": ""} {
		if os.Setenv(key, value) != nil {
			return invalid
		}
	}
	if syscall.Setgroups([]int{int(gid)}) != nil || syscall.Setgid(1000) != nil || syscall.Setuid(1000) != nil {
		return invalid
	}
	return syscall.Exec("/panel", []string{"/panel"}, os.Environ())
}
func init() {
	if os.Getenv("PANEL_UNRAID") == "1" && len(os.Args) == 1 {
		if err := unraid(); err != nil {
			println("unraid_start_failed: check private IPv4, port, Docker socket and dedicated appdata directories")
			os.Exit(1)
		}
	}
}
