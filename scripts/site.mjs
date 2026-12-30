import ui from '../content/ui.json' with { type: 'json' };
import estimates from '../content/estimate.json' with { type: 'json' };
import currentExam from '../content/exam.json' with { type: 'json' };
import links from '../content/links.json' with { type: 'json' };

export const base = 'https://www.quantotempofaltaenem.com';
export const locales = Object.keys(ui);
export const route = lang => lang === 'pt-BR' ? '/' : '/' + lang.toLowerCase() + '/';
export const alternate = lang => lang === 'es-419' ? 'es' : lang;
export const themes = ['light', 'dark', 'japanese', 'flip', 'digital'];
const methods = ['feynman', 'pomodoro', 'pareto'];
const references = ['Richard Feynman — The Feynman Technique', 'The New York Times — The Pomodoro Technique', 'Investopedia — Pareto Principle'];
const subjects = ['biology', 'physics', 'math'];
const shelves = [[0, 5, 7], [1, 3, 6, 8], [2, 4, 9]];
export const books = ['biologia-molecular', 'eletricidade', 'algebra-linear', 'fisica-mecanica-classica',
	'estatistica', 'fisiologia', 'dinamica-fluidos', 'bioquimica', 'circuitos-eletronicos', 'numeros-complexos'];
const flags = lang => `<span class="flag" aria-hidden="true" style="--row:${locales.indexOf(lang)}"></span>`;
const join = (items, render) => items.map(render).join('\n');
const list = items => `<ul>${join(items, item => `<li>${item}</li>`)}</ul>`;
const icon = (path, size = 20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const arrow = icon('M5 12h14m-7-7 7 7-7 7');
const calendar = icon('M4 5h16q2 0 2 2v13q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M7 2v6m10-6v6M2 11h20M7 16h2m4 0h3', 22);
const gear = icon('M10 2h4l.6 2.6 2 .9L19 4l2 3-1.4 2.2.6 1.3 2.3.5v3l-2.6.6-.9 1.7 1.4 2.2-2.5 2.4-2.3-1.5-1.3.5-.6 2.6h-3.4l-.6-2.6-1.9-.8L5.7 20.5 3.4 18l1.3-2.2-.7-1.7-2.5-.6v-3L4 10l.9-2-1.3-2.1L6 3.5 8.2 5l1.3-.5zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0', 26);
function external(key, content, cls = 'source', lang = '') {
	const rel = links[key].startsWith('https://link.amazon/') ? 'sponsored noopener' : 'noopener';
	return `<a class="${cls}" href="${links[key]}" target="_blank" rel="${rel}"${lang ? ` lang="${lang}"` : ''}>${content}${cls === 'book card' ? '' : arrow}</a>`;
}

function preferences(lang, u) {
	const heading = label => `<div class="menu-heading"><strong>${label}</strong><button type="button" class="close" aria-label="${u.close}">${icon('M5 5l14 14M19 5 5 19', 24)}</button></div>`;
	return `<div class="preferences">
	<details name="preferences">
		<summary id="language-toggle" aria-label="${u.language} · ${u.short} · ${u.name}">${flags(lang)}${u.short}${icon('M6 9l6 6 6-6', 16)}</summary>
		<nav class="menu" id="language-menu" aria-label="${u.language}">
			${heading(u.language)}
			${join(locales, l => `<a href="${route(l)}" lang="${l}" hreflang="${l}"${lang === l ? ' aria-current="page"' : ''}>${flags(l)}${ui[l].name}</a>`)}
		</nav>
	</details>
	<details name="preferences" hidden>
		<summary id="theme-toggle" aria-label="${u.settings}">${gear}</summary>
		<div class="menu" id="theme-menu">
			${heading(u.settings)}
			<p class="eyebrow">${u.theme}</p>
			${join(themes, (theme, i) => `<button type="button" data-theme-choice="${theme}" aria-pressed="${i === 0}"><span class="swatch" aria-hidden="true"></span>${u.choices[i]}</button>`)}
			<label><input type="checkbox" id="hide-clock">${u.hide}</label>
		</div>
	</details>
</div>`;
}

function hero(u, title, date, exam, estimate) {
	const timePassed = Date.parse(exam.gate) <= Date.now();
	const closed = u.closed + ' ' + u.pending;
	const fallback = estimate ? estimate.notice : timePassed ? closed : '';
	const emblem = icon('M12 3a9 9 0 1 1-6.36 2.64M12 7v5l3 2M8 2v4H4', 16);
	return `<section class="countdown" aria-labelledby="title">
	<h1 id="title">${u.title}</h1>
	<div role="timer" aria-label="${title}" aria-live="off" aria-describedby="status">
		<ul class="count" data-state="pending">
			${join(['days', 'hours', 'minutes', 'seconds'], (id, i) => `<li>
				<div class="display"><span class="value" id="${id}">--</span><span data-face aria-hidden="true"></span></div>
				<span class="unit">${u.units[i]}</span>
			</li>`)}
		</ul>
	</div>
	<div class="footer-container">
		${estimate ? `<span class="estimate-badge">${emblem}${estimate.badge}</span>` : ''}
		<time id="deadline" datetime="${exam.gate}"><strong>${calendar}${u.day} &nbsp;·&nbsp; ${date(exam.gate, true)}</strong>
			<span>${estimate ? estimate.estimatedGate : u.gate}</span></time>
		<p id="status" role="status" data-closed="${closed}" data-pending="${u.pending}" data-estimate="${estimate?.notice ?? ''}">${fallback}</p>
		<p class="quote" data-active="${u.quote}" data-rest="${u.rest}">${timePassed ? u.rest : u.quote}</p>
	</div>
</section>`;
}

function schedule(u, s, date, exam, estimate) {
	function dateCell(dates) {
		if (!dates.length) return estimate.tentative;
		return dates.map(time).join(' – ') + (estimate ? `<small>${estimate.tentative}</small>` : '');
	}
	const first = exam.gate.slice(0, 10);
	const time = day => `<time datetime="${day}">${date(day)}</time>`;
	const rows = ['waiver', 'result', 'appeals', 'registration'].map(key => [exam[key], u[key]]);
	rows.push([[first], u.day + ' · ' + u.firstSubjects], [[exam.second], u.next + ' · ' + u.secondSubjects]);
	return `<section id="table-metadata-before-exam" class="schedule wrap">
	<p class="eyebrow">${u.dates}</p>
	<h2 id="schedule-heading">${u.schedule} ${exam.edition}</h2>
	<p class="intro">${estimate ? `<strong>${estimate.notice}</strong> ${estimate.rationale}` : u.start}</p>
	<div class="exam-days">
		${join([first, exam.second], (day, i) => `<div><span class="eyebrow">${i === 0 ? u.day : u.next}${estimate ? ` · ${estimate.tentative}` : ''}</span>${time(day)}</div>`)}
	</div>
	<table aria-labelledby="schedule-heading"><tbody>
		${join(rows, ([dates, label]) => `<tr><th scope="row">${dateCell(dates)}</th><td>${label}</td></tr>`)}
	</tbody></table>
	<p>${estimate ? estimate.scheduleInfo : u.duration}</p>
	${external('participant', u.portal, 'primary')}
	<p class="eyebrow">${u.sources}</p>
	${external('educa', 'Educa Mais Brasil', 'source', 'pt-BR')}
	${external('g1', 'G1', 'source', 'pt-BR')}
	${external('inep', s.official)}
</section>`;
}

function study(s) {
	function picture(i, alt = '') {
		return `<picture><source media="(max-width: 599px)" srcset="/assets/img/${methods[i]}-480.webp"><img class="tech-image" src="/assets/img/${methods[i]}-720.webp" width="720" height="${i === 2 ? 480 : 720}" alt="${alt}" loading="lazy" decoding="async"></picture>`;
	}
	return `<section class="study-techniques" id="techniques">
	<div class="tinted"><div class="wrap">
		<p class="eyebrow">${s.preparation}</p>
		<h2>${s.title}</h2>
		<p class="intro">${s.intro}</p>
		<div class="cards">${join(s.methods, (m, i) => `<a href="#${methods[i]}" class="card">
			${picture(i)}<span class="eyebrow">${s.technique} 0${i + 1}</span>
			<strong>${m.name}</strong><span class="action">${s.view}${arrow}</span></a>`)}</div>
	</div></div>
	${join(s.methods, (m, i) => `<article id="${methods[i]}" class="technique wrap">
		<p class="eyebrow">${s.title} &nbsp; / &nbsp; 0${i + 1} / 03</p>
		<h3>${m.title}</h3>
		<div class="explanation"><figure>${picture(i, m.alt)}<figcaption class="caption">${m.caption}</figcaption></figure>
			<p>${m.description}</p></div>
		<div class="tips">
			<div><h4>${s.benefits}</h4>${list(m.benefits)}</div>
			<div><h4>${s.ai}</h4>${list(m.ai)}</div>
		</div>
		<h4 class="eyebrow">${s.examples}</h4>
		${join(m.examples, ([subject, text]) => `<p class="example"><strong>${subject}</strong>${text}</p>`)}
		<div class="references"><p class="eyebrow">${s.reference}</p>
			${external(methods[i], references[i], 'source', 'en')}
			<a class="back" href="#techniques">${s.back}${arrow}</a></div>
	</article>`)}
	<div class="tinted"><aside class="final-note wrap"><h3>${s.notes}</h3><p>${s.disclaimer}</p><p>${s.materials}</p></aside></div>
</section>`;
}

function guides(s) {
	function book(i) {
		const [name, topic] = s.books[i];
		const cover = `<span class="cover"><img loading="lazy" decoding="async" width="128" height="168" src="/assets/img/books/${books[i]}.webp" alt=""></span>`;
		return external(books[i], `${cover}<strong>${name}</strong><span>${topic}</span><span class="action">${s.search}${arrow}</span>`, 'book card');
	}
	return `<section class="manga-guides wrap" id="guides">
	<p class="eyebrow">${icon('M2 4q5-2 10 1 5-3 10-1v16q-5-2-10 1-5-3-10-1ZM12 5v16')} ${s.library}</p>
	<h2>${s.guides}</h2><p class="intro">${s.guidesIntro}</p>
	<div class="subjects">${join(subjects, (id, i) => `<a href="#${id}">${s.subjects[i]}${arrow}</a>`)}</div>
	${join(subjects, (id, i) => `<section class="shelf" id="${id}">
		<h3>${s.subjects[i]}</h3><div class="cards">${join(shelves[i], book)}</div>
		<a class="back" href="#guides">${s.backSubjects}${arrow}</a>
	</section>`)}
	${external('more', s.more, 'primary')}
	<div class="background-info">
		<h3>${s.origin}</h3><p>${s.originText}</p>${external('novatec', 'Novatec', 'source', 'pt-BR')}
		<h3>${s.impact}</h3>${list(s.impactList)}${external('impact', 'Unilasalle · PDF', 'source', 'pt-BR')}
	</div>
</section>
<footer class="tinted">© 2020–2027 Softcube 42. ${s.rights}</footer>`;
}

export function page(lang, s, exam = currentExam) {
	if (!['official', 'estimate'].includes(exam.mode)) throw Error('Unknown exam mode');
	const estimate = exam.mode === 'estimate' ? estimates[lang] : null;
	const u = ui[lang];
	const title = u.title.replace('\n', /^(ja|zh)/.test(lang) ? '' : ' ');
	const date = (iso, full = false) => new Intl.DateTimeFormat(lang, {
		day: 'numeric', month: 'long', year: full ? 'numeric' : undefined, timeZone: 'America/Sao_Paulo',
	}).format(new Date(iso.slice(0, 10) + 'T12:00:00Z'));
	const description = estimate ? estimate.description : `${u.schedule} ${exam.edition}. ${u.start}`;
	const url = base + route(lang);
	const image = base + '/assets/img/share.jpg';
	const schema = { '@context': 'https://schema.org', '@type': 'WebPage', name: title, url, description, inLanguage: lang, image };
	return `<!doctype html>
<html lang="${lang}" data-theme="light" data-edition-mode="${exam.mode}">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title>${title}</title>
	<meta name="description" content="${description}">
	<link rel="canonical" href="${url}">
	${join(locales, l => `<link rel="alternate" hreflang="${alternate(l)}" href="${base + route(l)}">`)}
	<link rel="alternate" hreflang="x-default" href="${base}/">
	<meta property="og:type" content="website">
	<meta property="og:title" content="${title}">
	<meta property="og:description" content="${description}">
	<meta property="og:url" content="${url}">
	<meta property="og:image" content="${image}">
	<meta property="og:image:width" content="1200">
	<meta property="og:image:height" content="630">
	<meta property="og:image:alt" content="${u.image}">
	<meta name="twitter:card" content="summary_large_image">
	<meta name="twitter:title" content="${title}">
	<meta name="twitter:description" content="${description}">
	<meta name="twitter:image" content="${image}">
	<meta name="twitter:image:alt" content="${u.image}">
	<script type="application/ld+json">${JSON.stringify(schema)}</script>
	<link rel="icon" href="/assets/img/icon.png">
	<script>
		try {
			const theme = localStorage.getItem('theme');
			if (${JSON.stringify(themes)}.includes(theme)) document.documentElement.dataset.theme = theme;
		} catch {}
	</script>
	<link rel="stylesheet" href="/styles.css">
	<script type="module" src="/countdown.js"></script>
	<script async src="https://www.googletagmanager.com/gtag/js?id=G-DSQWTZ96Z9"></script>
	<script>
		window.dataLayer = window.dataLayer || [];
		function gtag() { dataLayer.push(arguments); }
		gtag('js', new Date());
		gtag('config', 'G-DSQWTZ96Z9');
		gtag('config', 'G-JR98DB2BY2');
	</script>
</head>
<body>
${preferences(lang, u)}
<main class="main">
${hero(u, title, date, exam, estimate)}
${schedule(u, s, date, exam, estimate)}
${study(s)}
${guides(s)}
</main>
</body>
</html>
`;
}
