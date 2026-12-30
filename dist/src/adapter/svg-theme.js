const aqua = ['#a0ebe1', '#48cebf', '#139e99', '#06716f'];
const palettes = {
    github: ['#bcebd5', '#77dbb0', '#2bbb82', '#099467', '#026145'],
    aqua: [...aqua, '#075754'],
    bloom: ['#ebaab9', '#f88da5', '#ef5a7f', '#d62860', '#980943'],
    constellation: ['#8babdd', '#bcd9ff', '#9ddfff', '#ffffff', '#ffce61'],
};
const petals = Array.from({ length: 5 }, (_, i) => `<path transform="rotate(${72 * i})" d="M0 0C-6 -4 -3 -8 0 -6C3 -8 6 -4 0 0"/>`).join('');
const flower = petals + '<circle r="1.9" fill="#ffda71"/>';
const star = '<path d="M0 -7Q.6 -.7 5 0Q.6 .7 0 7Q-.6 .7 -5 0Q-.6 -.7 0 -7"/>';
export function parseTheme(name) {
    if (Object.hasOwn(palettes, name))
        return name;
    throw new Error('Unknown theme');
}
export function svgTheme(name, recent) {
    parseTheme(name);
    const bloom = name === 'bloom';
    const sky = name === 'constellation';
    const high = recent ? 5 : 4;
    let colors = palettes[name];
    if (!recent) {
        if (name === 'github')
            colors = ['#9be9a8', '#40c463', '#30a14e', '#216e39'];
        else if (name === 'aqua')
            colors = aqua;
        else
            colors = [colors[0], colors[1], colors[3], colors[4]];
    }
    const dark = sky ? colors : bloom ? ['#ad657b', '#df7494', '#ff9dab', '#ffb8af', '#ffdb9e'].slice(-high) : [...colors].reverse();
    const palette = (shades) => shades.map((c, i) => `.c${i + 1}{fill:${c}}`).join('');
    const effect = bloom ? `
    @keyframes blossom { from { transform:scale(.25) rotate(-30deg) } 75% { transform:scale(1.08) } }
    .flower { animation:blossom 550ms ease-out backwards }` : sky ? `
    @keyframes twinkle { from { transform:scale(.55); opacity:.45 } 65% { transform:scale(1.15) } }
    @keyframes trace { from { stroke-dashoffset:40 } to { stroke-dashoffset:0 } }
    .star { animation:twinkle 700ms ease-out backwards }
    .link { stroke-dasharray:40; animation:trace 500ms ease-out backwards }` : '';
    const style = `
    .c0{fill:${sky ? '#697ba1' : bloom ? '#d4bfc3' : recent ? '#ebf0ed' : '#ebeff2'}}${palette(colors)}
    .field{fill:${sky ? '#151e40' : '#fff7f5'}}.field-labels text{fill:${sky ? '#d3d8eb' : '#65545a'}}
    @media (prefers-color-scheme: dark) {
      .c0{fill:${sky ? '#697ba1' : bloom ? '#a57989' : recent ? '#1d2b2d' : '#202831'}}${palette(dark)}
      .field{fill:${sky ? '#151e40' : '#2f1d28'}}.field-labels text{fill:#d3d8eb}
    }
    @media (prefers-reduced-motion: no-preference) {
      @keyframes reveal { from { opacity:.22 } to { opacity:1 } }
      .week { animation:reveal 260ms ease-out backwards; animation-delay:calc(var(--week) * 11ms) }
      ${effect}
      .flower,.star,.link { animation-delay:calc(var(--week) * 11ms) }
    }`;
    function mark(x, y, level, caption = '') {
        const title = caption ? `<title>${caption}</title>` : '';
        if (!sky && !bloom) {
            return `<rect x="${x}" y="${y}" width="12" height="12" rx="${recent ? 2.6 : 2.5}" class="c${level}">${title}</rect>`;
        }
        let symbol;
        if (level < 2 || (sky && level === 2)) {
            symbol = `<circle r="${[1.5, sky ? 2 : 2.7, 2.9][level]}"/>`;
        }
        else {
            const scale = 1 - (high - level) * .15;
            const shape = sky ? (level >= high - 1 ? '<circle r="6.8" opacity=".16"/>' : '') + star : flower;
            symbol = `<g transform="scale(${scale})"><g class="${sky ? 'star' : 'flower'}">${shape}</g></g>`;
        }
        return `<g transform="translate(${x + 6} ${y + 6})" class="c${level}">${title}${symbol}</g>`;
    }
    // Keep links local to a single calendar year or rolling 365-day view.
    function grid() {
        let previous;
        const links = [];
        function cell(x, y, level, caption, week) {
            if (sky && level >= high - 1) {
                if (previous && Math.hypot(previous.x - x, previous.y - y) < 34) {
                    links.push(`<path class="link" style="--week:${week}" d="M${previous.x + 6} ${previous.y + 6}L${x + 6} ${y + 6}" stroke="#8bbafa" stroke-opacity=".45"/>`);
                }
                previous = { x, y };
            }
            return mark(x, y, level, caption);
        }
        function field(labels, cells) {
            if (!sky && !bloom)
                return labels + cells;
            return `<rect class="field" x="16" y="${recent ? 122 : -30}" width="832" height="136" rx="12"/><g class="field-labels">${labels}</g>${links.join('')}${cells}`;
        }
        return { cell, field };
    }
    function legend(x, y) {
        const background = sky || bloom ? `<rect class="field" x="${x - 4}" y="${y - 4}" width="${high * 15 + 20}" height="20" rx="5"/>` : '';
        return background + Array.from({ length: high + 1 }, (_, i) => mark(x + i * 15, y, i)).join('');
    }
    return { style, grid, legend };
}
