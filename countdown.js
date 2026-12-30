// A deadline without an explicit zone would depend on the visitor's device.
export function parseDeadline(value) {
	if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(Z|[+-]\d\d:\d\d)$/.test(value)) return NaN;
	const date = new Date(value.slice(0, 10) + 'T00:00:00Z');
	if (Number(value.slice(11, 13)) > 23 || isNaN(date) || !date.toISOString().startsWith(value.slice(0, 10))) return NaN;
	return Date.parse(value);
}

export function remaining(milliseconds) {
	if (!Number.isFinite(milliseconds)) return ['--', '--', '--', '--'];
	const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
	return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
		Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, '0'));
}

export function countdownState(left, mode) {
	if (!Number.isFinite(left)) return 'pending';
	if (mode === 'estimate') return left > 0 ? 'estimate' : 'pending';
	if (mode === 'official') return left > 0 ? 'active' : 'closed';
	return 'pending';
}

const segments = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
const positions = ['7 6', '57 6', '57 56', '7 106', '7 56', '7 6', '7 56'];

function digital(face, value, period) {
	const active = Math.ceil(60 * Math.min(1, Number(value) / period));
	const digits = [...value].map(digit => {
		const bars = positions.map((xy, i) => {
			const letter = 'abcdefg'[i];
			const rotate = 'adg'.includes(letter) ? '' : 'rotate(90)';
			const fill = segments[digit].includes(letter) ? 'currentColor' : '#0c3038';
			return `<path transform="translate(${xy}) ${rotate}" fill="${fill}" d="M1 0 7 -6H43L49 0 43 6H7Z"/>`;
		});
		return `<svg viewBox="0 0 64 112">${bars.join('')}</svg>`;
	});
	face.innerHTML = `<span data-ring data-value="${Number(value)}" data-active="${active}" style="--angle:${active * 6}deg"></span>
		<span data-segments data-value="${value}">${digits.join('')}</span>`;
}

function flip(face, previous, next) {
	// The new upper half is underneath the outgoing flap. The lower one opens last.
	face.innerHTML = `<span class="upper">${next}</span><span class="lower">${previous}</span>
		<span class="upper outgoing">${previous}</span><span class="lower incoming">${next}</span>`;
	face.lastElementChild.addEventListener('animationend', () => face.replaceChildren(), { once: true });
}

function init() {
	const root = document.documentElement;
	const timer = document.querySelector('.count');
	const status = document.querySelector('#status');
	const quote = document.querySelector('.quote');
	const deadline = parseDeadline(document.querySelector('#deadline')?.dateTime);
	const cells = [...timer.children].map(cell => ({
		text: cell.querySelector('.value'), face: cell.querySelector('[data-face]'),
	}));
	const reduced = matchMedia('(prefers-reduced-motion: reduce)');
	let timeout;
	let renderedState;
	root.classList.add('enhanced');

	function update(animate = false) {
		clearTimeout(timeout);
		const left = deadline - Date.now();
		const state = countdownState(left, root.dataset.editionMode);
		if (renderedState !== state) {
			renderedState = state;
			timer.dataset.state = state;
			quote.textContent = state === 'active' || state === 'estimate' ? quote.dataset.active : quote.dataset.rest;
			status.textContent = state === 'active' ? '' : status.dataset[state];
		}
		remaining(state === 'pending' ? NaN : left).forEach((value, index) => {
			const { text, face } = cells[index];
			const previous = text.textContent;
			if (animate && previous === value) return;
			text.textContent = value;
			face.replaceChildren();
			if (state === 'pending') return;
			if (root.dataset.theme === 'digital') digital(face, value, [365, 24, 60, 60][index]);
			if (root.dataset.theme === 'flip' && animate && !reduced.matches && !timer.hidden) {
				flip(face, previous, value);
			}
		});
		if (left > 0 && !document.hidden) timeout = setTimeout(() => update(true), left % 1000 || 1000);
	}

	const menus = document.querySelectorAll('.preferences details');
	const buttons = document.querySelectorAll('[data-theme-choice]');
	function dismiss(menu, restore = false) {
		menu.open = false;
		if (restore) menu.querySelector('summary').focus({ preventScroll: true });
	}
	function syncLinks() {
		for (const link of document.querySelectorAll('#language-menu a')) link.hash = location.hash;
	}
	function select(theme) {
		if (![...buttons].some(button => button.dataset.themeChoice === theme)) theme = 'light';
		root.dataset.theme = theme;
		for (const option of buttons) option.setAttribute('aria-pressed', option.dataset.themeChoice === theme);
		update();
	}
	for (const menu of menus) {
		menu.addEventListener('toggle', () => {
			if (menu.open) {
				syncLinks();
				for (const other of menus) if (other !== menu) dismiss(other);
			}
		});
		menu.querySelector('.close').onclick = () => dismiss(menu, true);
		menu.addEventListener('keydown', event => {
			if (event.key === 'Escape' && menu.open) dismiss(menu, true);
		});
	}
	for (const type of ['pointerdown', 'focusin']) {
		document.addEventListener(type, event => {
			for (const menu of menus) if (menu.open && !menu.contains(event.target)) dismiss(menu);
		});
	}
	for (const option of buttons) {
		option.onclick = () => {
			select(option.dataset.themeChoice);
			try { localStorage.setItem('theme', root.dataset.theme); } catch { /* Session only. */ }
			dismiss(option.closest('details'), true);
		};
	}
	document.querySelector('#hide-clock').onchange = event => {
		timer.hidden = event.target.checked;
		update();
	};
	document.querySelector('#theme-toggle').parentElement.hidden = false;
	window.addEventListener('hashchange', syncLinks);
	document.addEventListener('visibilitychange', () => update());
	reduced.addEventListener('change', () => update());
	window.addEventListener('pageshow', event => {
		if (event.persisted) {
			for (const menu of menus) dismiss(menu);
			try { select(localStorage.getItem('theme') || root.dataset.theme); } catch { /* Keep selection. */ }
		}
		update();
	});
	select(root.dataset.theme);
	syncLinks();
}

if (typeof document !== 'undefined') init();
