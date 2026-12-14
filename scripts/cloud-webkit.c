// Debian WebKitGTK uses a compiled-in absolute path to its process helpers.
// Resolve that directory in the Cloud user's extracted package tree.
#define _GNU_SOURCE
#include <dlfcn.h>
#include <string.h>

void *g_subprocess_launcher_spawnv(void *launcher, const char *const argv[], void *error) {
    const char prefix[] = "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/";
    typeof(&g_subprocess_launcher_spawnv) spawn = dlsym(RTLD_NEXT, "g_subprocess_launcher_spawnv");
    if (strncmp(argv[0], prefix, sizeof(prefix)-1)) return spawn(launcher, argv, error);
    size_t count = 0;
    while (argv[count]) count++;
    const char *local[count+1];
    memcpy(local, argv, sizeof(local));
    char path[4096] = "/workspace/.toolbox/sys";
    if (strlen(path) + strlen(argv[0]) >= sizeof(path)) return spawn(launcher, argv, error);
    local[0] = strcat(path, argv[0]);
    return spawn(launcher, local, error);
}
