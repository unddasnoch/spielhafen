package storage

import (
	"os"
	"syscall"
)

func private(st os.FileInfo) bool {
	return st.Mode().Perm()&0077 == 0 && st.Sys().(*syscall.Stat_t).Uid == uint32(os.Geteuid())
}
func space(p string) (uint64, error) {
	var st syscall.Statfs_t
	err := syscall.Statfs(p, &st)
	return st.Bavail * uint64(st.Bsize), err
}
func single(f *os.File) bool {
	st, e := f.Stat()
	return e == nil && st.Sys().(*syscall.Stat_t).Nlink == 1
}
func flush(root *os.Root, dir string) error {
	d, e := root.Open(dir)
	if e != nil {
		return e
	}
	defer d.Close()
	return d.Sync()
}
