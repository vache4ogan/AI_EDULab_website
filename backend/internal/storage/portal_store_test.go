package storage

import (
	"os"
	"path/filepath"
	"reflect"
	"testing"

	"github.com/vache4ogan/AI_EDULab_website/backend/internal/domain"
)

func TestOpenPortalStorePreservesInvalidFile(t *testing.T) {
	for _, contents := range []string{"", "null", "{broken"} {
		path := filepath.Join(t.TempDir(), "portal-state.json")
		if err := os.WriteFile(path, []byte(contents), 0o600); err != nil {
			t.Fatal(err)
		}
		if _, err := OpenPortalStore(path); err == nil {
			t.Fatalf("opened invalid portal state %q", contents)
		}
		got, err := os.ReadFile(path)
		if err != nil || string(got) != contents {
			t.Fatalf("existing state was changed: %q (%v)", got, err)
		}
	}
}

func TestFailedClaimPreservesInMemoryState(t *testing.T) {
	store := NewPortalStore()
	store.filePath = t.TempDir() // Renaming a file over this directory must fail.
	before := store.GetFacultyWorkspace()
	claim := domain.ClaimInput{StudentFullName: "Test Student"}
	if _, err := store.ClaimTask(before.Tasks[0].ID, claim); err == nil {
		t.Fatal("task claim succeeded despite persistence failure")
	}
	if _, err := store.ClaimTopic(before.Topics[0].ID, claim); err == nil {
		t.Fatal("topic claim succeeded despite persistence failure")
	}
	if !reflect.DeepEqual(store.GetFacultyWorkspace(), before) {
		t.Fatal("failed claims modified the workspace")
	}
}
