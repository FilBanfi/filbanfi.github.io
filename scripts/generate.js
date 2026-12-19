const fs = require('fs');
const https = require('https');
const { marked } = require('marked');

const projects = JSON.parse(fs.readFileSync('projects.json', 'utf8'));
const enrichedProjects = [];

if (!fs.existsSync('projects')) fs.mkdirSync('projects');

function fetchJson(url) {
    return new Promise((resolve, reject) => {
        https.get(url, { headers: { 'User-Agent': 'FilBanfi-Site-Generator' } }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => res.statusCode === 200 ? resolve(JSON.parse(data)) : reject(new Error(`Status ${res.statusCode}`)));
        }).on('error', reject);
    });
}

function fetchText(url) {
    return new Promise((resolve, reject) => {
        https.get(url, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => res.statusCode === 200 ? resolve(data) : reject(new Error(`Status ${res.statusCode}`)));
        }).on('error', reject);
    });
}

function getStabilityLabel(code) {
    const labels = { 'A': 'Alpha', 'B': 'Beta', 'S': 'Stable' };
    return labels[code] || code;
}

function getMaintenanceLabel(code) {
    const labels = { 'A': 'Active', 'P': 'Paused', 'D': 'Deprecated' };
    return labels[code] || code;
}

function buildPageHtml(projectName, title, htmlContent, badgesHtml, shortDesc, extraPages, isSubpage) {
    const cssPath = isSubpage ? '../../style.css' : '../style.css';
    const backPath = isSubpage ? '../../index.html' : '../index.html';
    const projectsPath = isSubpage ? '../../projects.html' : '../projects.html';
    const avatarUrl = 'https://avatars.githubusercontent.com/FilBanfi';

    let extraPagesLinks = '';
    if (extraPages && extraPages.length > 0 && !isSubpage) {
        extraPagesLinks = `
            <div class="extra-pages-nav">
                <h3>Related pages</h3>
                <ul>
                    ${extraPages.map(ep => `<li><a href="${projectName}/${ep.file.replace('.md', '')}.html">${ep.title}</a></li>`).join('')}
                </ul>
            </div>`;
    }

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title} - FilBanfi</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@10..48,400..900&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="${cssPath}">
    <link rel="icon" href="https://avatars.githubusercontent.com/FilBanfi" type="image/png">
</head>
<body>
    <header>
        <nav>
            <a href="${backPath}" class="logo">
                <img src="${avatarUrl}" alt="FilBanfi">
                FilBanfi
            </a>
            <ul>
                <li><a href="${backPath}">Home</a></li>
                <li><a href="${projectsPath}">Projects</a></li>
            </ul>
        </nav>
    </header>
    <main>
        <section class="project-page">
            <a href="${projectsPath}" class="back-link">← All projects</a>
            <div class="project-header">
                <img src="${projectName.toLowerCase()}-logo.webp" alt="${title} logo" onerror="this.style.display='none'">
                <h1>${title}</h1>
            </div>
            ${shortDesc ? `<p class="project-desc">${shortDesc}</p>` : ''}
            ${badgesHtml ? `<div class="tags">${badgesHtml}</div>` : ''}
            <article class="readme-content">${htmlContent}</article>
            ${extraPagesLinks}
        </section>
    </main>
    <footer><p>© 2026 FilBanfi · Open Source & Privacy First</p></footer>
</body>
</html>`;
}

async function run() {
    for (const p of projects) {
        try {
            console.log(`Processing ${p.id}...`);

            const repoData = await fetchJson(`https://api.github.com/repos/${p.repo}`);
            const shortDesc = repoData.description || '';
            enrichedProjects.push({ ...p, shortDesc });
            const projectName = p.repo.split('/')[1];

            const badgesHtml = `
                <span class="badge badge-stability" title="Stability: ${getStabilityLabel(p.stability)}">${p.stability}</span>
                <span class="badge badge-maintenance" title="Maintenance: ${getMaintenanceLabel(p.maintenance)}">${p.maintenance}</span>
                ${p.languages.map(l => `<span class="badge">${l}</span>`).join('')}
            `;

            // 1. Pagina principale
            let readmeHtml = '<p>README not available.</p>';
            for (const branch of ['main', 'master']) {
                try {
                    const md = await fetchText(`https://raw.githubusercontent.com/${p.repo}/${branch}/README.md`);
                    readmeHtml = marked.parse(md);
                    break;
                } catch (e) { continue; }
            }

            const mainPage = buildPageHtml(p.id, projectName, readmeHtml, badgesHtml, shortDesc, p.extraPages, false);
            fs.writeFileSync(`projects/${p.id}.html`, mainPage);
            console.log(`  ✅ Generated projects/${p.id}.html`);

            // 2. Pagine extra (nascoste)
            if (p.extraPages && p.extraPages.length > 0) {
                const subfolder = `projects/${p.id}`;
                if (!fs.existsSync(subfolder)) fs.mkdirSync(subfolder);

                for (const ep of p.extraPages) {
                    let found = false;
                    for (const branch of ['main', 'master']) {
                        try {
                            const md = await fetchText(`https://raw.githubusercontent.com/${p.repo}/${branch}/${ep.file}`);
                            const htmlContent = marked.parse(md);
                            const fileName = ep.file.toLowerCase().replace('.md', '');
                            const subPage = buildPageHtml(p.id, `${ep.title} - ${projectName}`, htmlContent, '', '', null, true);
                            fs.writeFileSync(`${subfolder}/${fileName}.html`, subPage);
                            console.log(`  ✅ Generated projects/${p.id}/${fileName}.html`);
                            found = true;
                            break;
                        } catch (e) { continue; }
                    }
                    if (!found) console.log(`  ⚠️ Could not find ${ep.file} for ${p.id}`);
                }
            }
        } catch (err) {
            console.error(`❌ Failed ${p.id}:`, err.message);
        }
    }

    fs.writeFileSync('projects-data.json', JSON.stringify(enrichedProjects, null, 2));
    console.log('✅ Generated projects-data.json');
}

run();
