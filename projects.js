async function loadProjects() {
    try {
        const response = await fetch('projects-data.json');
        const projects = await response.json();
        
        // 1. Renderizza progetti pinnati in homepage
        const pinnedContainer = document.getElementById('pinned-projects');
        if (pinnedContainer) {
            const pinned = projects.filter(p => p.pinned);
            pinnedContainer.innerHTML = pinned.map(p => `
                <article class="project-card">
                    <h3>${p.repo.split('/')[1]}</h3>
                    <p>${p.shortDesc}</p>
                    <div class="tags">
                        <span class="badge badge-stability" title="Stability: ${getStabilityLabel(p.stability)}">${p.stability}</span>
                        <span class="badge badge-maintenance" title="Maintenance: ${getMaintenanceLabel(p.maintenance)}">${p.maintenance}</span>
                        ${p.languages.map(l => `<span class="badge">${l}</span>`).join('')}
                    </div>
                    <a href="projects/${p.id}.html" class="card-link">Discover more →</a>
                </article>
            `).join('');
        }
        
        // 2. Renderizza tabella in projects.html
        const projectList = document.getElementById('project-list');
        if (projectList) {
            projectList.innerHTML = projects.map(p => `
                <tr class="project-row" 
                    data-stability="${p.stability}" 
                    data-maintenance="${p.maintenance}" 
                    data-platform="${p.platforms.join(' ')}"
                    data-lang="${p.languages.join(' ')}">
                    <td><a href="projects/${p.id}.html">${p.repo.split('/')[1]}</a></td>
                    <td>
                        <span class="badge badge-stability" title="Stability">${p.stability}</span>
                        <span class="badge badge-maintenance" title="Maintenance">${p.maintenance}</span>
                    </td>
                    <td>${p.platforms.join(', ')}</td>
                    <td>${p.languages.join(', ')}</td>
                </tr>
            `).join('');
            
            initFilters(projects);
        }
    } catch (error) {
        console.error('Error loading projects:', error);
    }
}

function getStabilityLabel(code) {
    const labels = { 'A': 'Alpha', 'B': 'Beta', 'S': 'Stable' };
    return labels[code] || code;
}

function getMaintenanceLabel(code) {
    const labels = { 'A': 'Active', 'P': 'Paused', 'D': 'Deprecated' };
    return labels[code] || code;
}

function generateFilterButtons(containerId, type, values) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    let html = `<button class="filter-btn active" data-filter="all" data-type="${type}">All</button>`;
    values.forEach(val => {
        html += `<button class="filter-btn" data-filter="${val}" data-type="${type}">${val}</button>`;
    });
    container.innerHTML = html;
}

function initFilters(projects) {
    const searchInput = document.getElementById('search');
    
    // Estrai valori unici per ogni categoria e ordineli alfabeticamente
    const stabilities = [...new Set(projects.map(p => p.stability))].sort();
    const maintenances = [...new Set(projects.map(p => p.maintenance))].sort();
    const platforms = [...new Set(projects.flatMap(p => p.platforms))].sort();
    const languages = [...new Set(projects.flatMap(p => p.languages))].sort();

    // Genera i bottoni dinamicamente
    generateFilterButtons('stability-filters', 'stability', stabilities);
    generateFilterButtons('maintenance-filters', 'maintenance', maintenances);
    generateFilterButtons('platform-filters', 'platform', platforms);
    generateFilterButtons('lang-filters', 'lang', languages);

    // Stato iniziale dei filtri
    const activeFilters = {
        stability: 'all',
        maintenance: 'all',
        platform: 'all',
        lang: 'all'
    };

    // Gestione click sui bottoni filtro
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const type = btn.getAttribute('data-type');
            const filter = btn.getAttribute('data-filter');
            
            // Disattiva gli altri bottoni dello stesso gruppo
            document.querySelectorAll(`.filter-btn[data-type="${type}"]`).forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            activeFilters[type] = filter;
            applyFilters();
        });
    });
    
    // Gestione ricerca testuale
    if (searchInput) {
        searchInput.addEventListener('input', applyFilters);
    }
    
    // Funzione di applicazione filtri
    function applyFilters() {
        const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';
        const rows = document.querySelectorAll('.project-row');
        
        rows.forEach(row => {
            const stability = row.getAttribute('data-stability');
            const maintenance = row.getAttribute('data-maintenance');
            const platforms = row.getAttribute('data-platform').toLowerCase();
            const langs = row.getAttribute('data-lang').toLowerCase();
            const text = row.textContent.toLowerCase();
            
            // Controlla ogni condizione (se è 'all' o se corrisponde)
            const matchStability = activeFilters.stability === 'all' || stability === activeFilters.stability;
            const matchMaintenance = activeFilters.maintenance === 'all' || maintenance === activeFilters.maintenance;
            const matchPlatform = activeFilters.platform === 'all' || platforms.includes(activeFilters.platform.toLowerCase());
            const matchLang = activeFilters.lang === 'all' || langs.includes(activeFilters.lang.toLowerCase());
            const matchSearch = text.includes(searchTerm);
            
            // Mostra solo se TUTTE le condizioni sono vere
            if (matchStability && matchMaintenance && matchPlatform && matchLang && matchSearch) {
                row.classList.remove('hidden');
            } else {
                row.classList.add('hidden');
            }
        });
    }
}

loadProjects();
