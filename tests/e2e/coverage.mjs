// A shortened, filtered or skipped full matrix must never count as release coverage.
export default class CoverageReporter {
	onBegin(config, suite) {
		if (process.env.FULL_MATRIX !== '1') return;
		const chromium = suite.suites.find(project => project.project()?.name === 'chromium');
		if (chromium) this.matrix = chromium.allTests().filter(test => test.tags.includes('@matrix'));
	}

	onEnd() {
		if (!this.matrix) return;
		const passed = this.matrix.filter(test => test.outcome() === 'expected');
		const count = new Set(passed.map(test => test.title)).size;
		console.log(`Chromium matrix: ${count}/270 distinct combinations passed.`);
		if (count !== 270 || this.matrix.length !== 270) return { status: 'failed' };
	}
}
