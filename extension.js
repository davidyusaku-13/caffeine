import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gio from 'gi://Gio';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {QuickToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';

// org.gnome.SessionManager.Inhibit flags
const INHIBIT_SUSPEND = 4;
const INHIBIT_IDLE = 8;

const CaffeineToggle = GObject.registerClass(
class CaffeineToggle extends QuickToggle {
    constructor(onIcon, offIcon) {
        super({
            title: 'Caffeine',
            toggleMode: true,
        });
        this._onIcon = onIcon;
        this._offIcon = offIcon;
        this.connect('notify::checked', () => this._sync());
        this._sync();
    }

    _sync() {
        this.gicon = this.checked ? this._onIcon : this._offIcon;
        this.subtitle = this.checked ? 'Staying awake' : null;
    }
});

const CaffeineIndicator = GObject.registerClass(
class CaffeineIndicator extends SystemIndicator {
    constructor(settings, onIcon, offIcon) {
        super();

        this._icon = this._addIndicator();
        this._icon.gicon = onIcon;

        this._toggle = new CaffeineToggle(onIcon, offIcon);
        this._toggle.bind_property('checked', this._icon, 'visible',
            GObject.BindingFlags.SYNC_CREATE);
        this.quickSettingsItems.push(this._toggle);

        this._cookie = null;
        this._pending = null;
        this._toggle.connect('notify::checked', () => this._sync());

        // Restore the saved state (inhibiting right away if it was on) and
        // save every change, so the toggle survives logouts and reboots.
        this._settings = settings;
        this._settings.bind('enabled', this._toggle, 'checked',
            Gio.SettingsBindFlags.DEFAULT);
    }

    _sync() {
        if (this._toggle.checked)
            this._inhibit();
        else
            this._uninhibit();
    }

    _inhibit() {
        if (this._cookie !== null || this._pending)
            return;

        const cancellable = new Gio.Cancellable();
        this._pending = cancellable;
        Gio.DBus.session.call(
            'org.gnome.SessionManager',
            '/org/gnome/SessionManager',
            'org.gnome.SessionManager',
            'Inhibit',
            new GLib.Variant('(susu)', [
                'caffeine', 0, 'Caffeine is on', INHIBIT_SUSPEND | INHIBIT_IDLE,
            ]),
            new GLib.VariantType('(u)'),
            Gio.DBusCallFlags.NONE, -1, cancellable,
            (conn, res) => {
                if (this._pending === cancellable)
                    this._pending = null;
                try {
                    const [cookie] = conn.call_finish(res).deepUnpack();
                    this._cookie = cookie;
                } catch (e) {
                    if (!e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                        console.error(`Caffeine: Inhibit failed: ${e.message}`);
                    return;
                }
                // The toggle may have been switched off while we waited.
                if (!this._toggle.checked)
                    this._uninhibit();
            });
    }

    _uninhibit() {
        if (this._pending) {
            this._pending.cancel();
            this._pending = null;
        }
        if (this._cookie === null)
            return;

        const cookie = this._cookie;
        this._cookie = null;
        Gio.DBus.session.call(
            'org.gnome.SessionManager',
            '/org/gnome/SessionManager',
            'org.gnome.SessionManager',
            'Uninhibit',
            new GLib.Variant('(u)', [cookie]),
            null, Gio.DBusCallFlags.NONE, -1, null,
            (conn, res) => {
                try {
                    conn.call_finish(res);
                } catch (e) {
                    console.error(`Caffeine: Uninhibit failed: ${e.message}`);
                }
            });
    }

    destroy() {
        Gio.Settings.unbind(this._toggle, 'checked');
        this._settings = null;
        this._uninhibit();
        this.quickSettingsItems.forEach(item => item.destroy());
        super.destroy();
    }
});

export default class CaffeineExtension extends Extension {
    enable() {
        const icon = name => Gio.FileIcon.new(
            this.dir.get_child('icons').get_child(`${name}.svg`));

        this._indicator = new CaffeineIndicator(this.getSettings(),
            icon('caffeine-on-symbolic'), icon('caffeine-off-symbolic'));
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
    }

    disable() {
        // metadata.json lists "unlock-dialog" in session-modes, so locking the
        // screen does not call this and the inhibitor survives a screen lock.
        this._indicator?.destroy();
        this._indicator = null;
    }
}
