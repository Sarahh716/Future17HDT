import locales from './locales.json';

export type Lang = 'pt' | 'en';
type MessageKey = keyof typeof locales.pt;

export const i18n = $state({ lang: 'pt' as Lang });

export function setLang(l: Lang) {
	i18n.lang = l;
	try { localStorage.setItem('lang', l); } catch { /* private mode: keep in memory only */ }
	document.documentElement.lang = l === 'pt' ? 'pt-BR' : 'en';
}

export function initLang() {
	let saved: string | null = null;
	try { saved = localStorage.getItem('lang'); } catch { /* ignore */ }
	setLang(saved === 'en' ? 'en' : 'pt');
}

/** Translate a UI key and replace named placeholders with the supplied values. */
export function t(key: string, values: Record<string, string | number> = {}): string {
	if (!Object.prototype.hasOwnProperty.call(locales.pt, key)) return key;
	const messageKey = key as MessageKey;
	const template = locales[i18n.lang][messageKey];
	return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (placeholder, name: string) => {
		const value = values[name];
		return value === undefined ? placeholder : String(value);
	});
}

/** Translate a value by prefix, falling back to the original value when no key exists. */
export function tr(prefix: string, value: string): string {
	const key = `${prefix}.${value}`;
	return Object.prototype.hasOwnProperty.call(locales.pt, key) ? t(key) : value;
}

/** Localized data field: pt -> f_pt ?? f ; en -> f_en ?? f_pt ?? f. */
export function L(o: any, f: string): string | null {
	const pt = o[`${f}_pt`] ?? o[f] ?? null;
	return i18n.lang === 'en' ? (o[`${f}_en`] ?? pt) : pt;
}
