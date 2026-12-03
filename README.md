# Caffeine

A GNOME Shell extension that keeps your machine awake. Flip the **Caffeine**
toggle in Quick Settings and the screen won't blank or dim, the session won't
go idle, and the machine won't suspend automatically, until you switch it off.

- A cup icon shows in the top bar while it's on.
- It stays on through screen locks.
- The toggle state is remembered across logouts and reboots.

Works with GNOME Shell 45 to 50.

## Install

You need `git` and `glib-compile-schemas` (from `glib2`, installed on any
GNOME desktop).

```sh
git clone https://github.com/davidyusaku-13/caffeine.git
cd caffeine
gnome-extensions pack --extra-source=icons --force
gnome-extensions install --force caffeine@davidyusaku.shell-extension.zip
glib-compile-schemas ~/.local/share/gnome-shell/extensions/caffeine@davidyusaku/schemas/
```

Then:

1. Log out and back in. On Wayland, GNOME only picks up new extensions at login.
2. Turn the extension on:
   ```sh
   gnome-extensions enable caffeine@davidyusaku
   ```
   or switch it on in the **Extensions** app.
3. Open Quick Settings (top-right corner) and switch on **Caffeine**.

### For development

Link the repo instead of installing a copy, so your edits apply at your next
login:

```sh
glib-compile-schemas schemas/
ln -sfn "$PWD" ~/.local/share/gnome-shell/extensions/caffeine@davidyusaku
```

Run `glib-compile-schemas schemas/` again whenever you change the schema.

## Check it's working

With the toggle on:

```sh
gnome-session-inhibit --list
```

should list an inhibitor with the reason "Caffeine is on".

If the toggle doesn't appear, look for errors in the shell log:

```sh
journalctl -f -o cat /usr/bin/gnome-shell
```

## Uninstall

```sh
gnome-extensions uninstall caffeine@davidyusaku
```

If you linked the repo for development, remove the link instead:

```sh
rm ~/.local/share/gnome-shell/extensions/caffeine@davidyusaku
```

## How it works

While the toggle is on, the extension holds an inhibitor from
`org.gnome.SessionManager` that blocks idle and suspend, and releases it when
you switch the toggle off or disable the extension. The toggle state is stored
in the GSettings key `org.gnome.shell.extensions.caffeine enabled`.
