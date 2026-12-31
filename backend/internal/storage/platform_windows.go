package storage

import (
	"golang.org/x/sys/windows"
	"os"
)

// Native Windows only benchmarks file operations. A POSIX permission mask
// cannot establish privacy of Windows ACLs.
func private(os.FileInfo) bool { return false }
func space(p string) (uint64, error) {
	path, e := windows.UTF16PtrFromString(p)
	if e != nil {
		return 0, e
	}
	var n uint64
	e = windows.GetDiskFreeSpaceEx(path, &n, nil, nil)
	return n, e
}
func single(f *os.File) bool {
	var st windows.ByHandleFileInformation
	return windows.GetFileInformationByHandle(windows.Handle(f.Fd()), &st) == nil && st.NumberOfLinks == 1 && st.FileAttributes&windows.FILE_ATTRIBUTE_REPARSE_POINT == 0
}

// Windows does not support fsync on a directory. Flush the file before rename.
func flush(*os.Root, string) error { return nil }
