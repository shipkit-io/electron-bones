import { $errors } from '@/config/strings';
import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';
import { getOS } from '@/utils/getOS';
import { NotificationOptions } from '@/types/notification';
import { ipcChannels } from '../config/ipc-channels';
import { SettingsType } from '../config/settings';

// Typed as string[] on purpose: this is the contextBridge allowlist and the whole
// point is to validate an untrusted `string` against it. Left as the inferred
// literal-union array, every `channels.includes(channel)` below is TS2345
// (LAC-7227). The runtime check is unchanged.
const channels: string[] = Object.values(ipcChannels);

const electronHandler = {
	os: getOS(),
	setSettings: (settings: Partial<SettingsType>) =>
		ipcRenderer.send(ipcChannels.SET_SETTINGS, settings),
	setKeybind: (keybind: string, accelerator: string) =>
		ipcRenderer.send(ipcChannels.SET_KEYBIND, keybind, accelerator),
	triggerAppMenuItemById: (id: string) =>
		ipcRenderer.send(ipcChannels.TRIGGER_APP_MENU_ITEM_BY_ID, id),
	notify: (options: NotificationOptions) =>
		ipcRenderer.send(ipcChannels.APP_NOTIFICATION, options),
	playSound: (sound: string) => ipcRenderer.send(ipcChannels.PLAY_SOUND, sound),
	openUrl: (url: string) => ipcRenderer.send(ipcChannels.OPEN_URL, url),
	windowMinimize: () => ipcRenderer.send(ipcChannels.WINDOW_MINIMIZE),
	windowMaximize: () => ipcRenderer.send(ipcChannels.WINDOW_MAXIMIZE),
	windowClose: () => ipcRenderer.send(ipcChannels.WINDOW_CLOSE),
	windowIsMaximized: () => ipcRenderer.invoke(ipcChannels.WINDOW_IS_MAXIMIZED),
	ipcRenderer: {
		invoke(channel: string, ...args: unknown[]) {
			if (!channels.includes(channel)) {
				throw new Error(`${$errors.invalidChannel}: ${channel}`);
			}
			return ipcRenderer.invoke(channel, ...args);
		},
		send(channel: string, ...args: unknown[]) {
			if (!channels.includes(channel)) {
				return;
			}
			return ipcRenderer.send(channel, ...args);
		},
		on(channel: string, func: (...args: unknown[]) => void) {
			if (!channels.includes(channel)) {
				return;
			}
			const subscription = (_event: IpcRendererEvent, ...args: unknown[]) =>
				func(...args);
			ipcRenderer.on(channel, subscription);

			return () => {
				ipcRenderer.removeListener(channel, subscription);
			};
		},
		once(channel: string, func: (...args: unknown[]) => void): (() => void) | undefined {
			if (!channels.includes(channel)) {
				return undefined;
			}
			const subscription = (_event: IpcRendererEvent, ...args: unknown[]) =>
				func(...args);
			ipcRenderer.once(channel, subscription);
			return () => {
				ipcRenderer.removeListener(channel, subscription);
			};
		},
		removeAllListeners(channel: string) {
			ipcRenderer.removeAllListeners(channel);
		},
	},
};

contextBridge.exposeInMainWorld('electron', electronHandler);

export type ElectronHandler = typeof electronHandler;
