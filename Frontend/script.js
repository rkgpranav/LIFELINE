const API = "http://127.0.0.1:5000";

const FACILITY_ICONS = {
    "Power Station": "⚡",
    "Water Treatment Plant": "💧",
    "City Hospital": "🏥",
    "Mobile Tower": "📡",
    "Railway Station": "🚆",
    "Emergency Centre": "🚨",
    "Food Storage Centre": "🍱",
    "Data Centre": "🖥️",
    "Sewage Treatment Plant": "♻️",
    "Fire Station": "🚒",
    "Police Station": "👮",
    "Fuel Depot": "⛽",
    "Airport": "✈️",
    "School": "🏫",
    "Residential Area": "🏘️"
};

const FACILITIES = [
    { name: "Power Station", category: "Energy", tier: 0, mttr: 4.5 },
    { name: "Fuel Depot", category: "Logistics", tier: 0, mttr: 3.0 },
    { name: "Water Treatment Plant", category: "Utilities", tier: 1, mttr: 5.0 },
    { name: "Mobile Tower", category: "Telecom", tier: 1, mttr: 2.5 },
    { name: "Data Centre", category: "Digital", tier: 1, mttr: 3.5 },
    { name: "Sewage Treatment Plant", category: "Sanitation", tier: 1, mttr: 4.0 },
    { name: "City Hospital", category: "Healthcare", tier: 2, mttr: 2.0 },
    { name: "Emergency Centre", category: "Command", tier: 2, mttr: 1.5 },
    { name: "Fire Station", category: "Response", tier: 2, mttr: 1.5 },
    { name: "Police Station", category: "Security", tier: 2, mttr: 1.5 },
    { name: "Food Storage Centre", category: "Supply", tier: 2, mttr: 3.0 },
    { name: "Railway Station", category: "Transit", tier: 2, mttr: 4.0 },
    { name: "Airport", category: "Aviation", tier: 2, mttr: 5.0 },
    { name: "School", category: "Civic", tier: 3, mttr: 2.0 },
    { name: "Residential Area", category: "Population", tier: 3, mttr: 3.0 }
];

// Directed edges: feeder -> dependent
const DEPENDENCIES = {
    "Power Station": [
        "Water Treatment Plant",
        "Mobile Tower",
        "Data Centre",
        "Sewage Treatment Plant",
        "City Hospital",
        "Railway Station",
        "Airport"
    ],
    "Fuel Depot": [
        "Emergency Centre",
        "Fire Station",
        "Police Station",
        "Food Storage Centre",
        "Airport"
    ],
    "Water Treatment Plant": ["City Hospital", "Residential Area", "School"],
    "Mobile Tower": ["Emergency Centre", "Police Station", "Residential Area"],
    "Data Centre": ["Emergency Centre", "Railway Station", "Airport"],
    "Sewage Treatment Plant": ["Residential Area", "School"],
    "City Hospital": ["Residential Area"],
    "Emergency Centre": ["Fire Station", "Police Station"],
    "Fire Station": ["Residential Area", "School"],
    "Police Station": ["Residential Area"],
    "Food Storage Centre": ["Residential Area", "School"],
    "Railway Station": ["Food Storage Centre"],
    "Airport": ["Emergency Centre"]
};

const state = {
    mode: "local", // "local" | "api"
    viewMode: "graph", // "graph" | "grid"
    multiFault: false,
    failedRoots: [],
    shields: new Set(),
    latestSimulation: null
};

// --- GRAPH & CASCADE ENGINE ---
function computeCascade(roots, shieldsSet) {
    const validRoots = roots.filter(name => !shieldsSet.has(name));
    const rootSet = new Set(validRoots);
    const tiers = [];
    const visited = new Set(rootSet);
    let frontier = [...validRoots];
    const edgesTriggered = [];

    while (frontier.length > 0) {
        const nextFrontier = [];
        for (const src of frontier) {
            const targets = DEPENDENCIES[src] || [];
            for (const dst of targets) {
                if (shieldsSet.has(dst)) continue;
                if (!visited.has(dst)) {
                    visited.add(dst);
                    nextFrontier.push(dst);
                    edgesTriggered.push([src, dst]);
                }
            }
        }
        if (nextFrontier.length > 0) {
            tiers.push(nextFrontier);
        }
        frontier = nextFrontier;
    }

    const affected = tiers.flat();
    return {
        roots: validRoots,
        tiers,
        affected,
        totalAffected: affected.length,
        edgesTriggered
    };
}

function computeCriticality(shieldsSet = new Set()) {
    return FACILITIES.map(f => {
        const sim = computeCascade([f.name], shieldsSet);
        return { facility: f.name, category: f.category, impact_score: sim.totalAffected };
    }).sort((a, b) => b.impact_score - a.impact_score);
}

function computeRecoveryPlan(simResult) {
    if (!simResult || simResult.roots.length === 0) return [];
    const remainingDown = new Set([...simResult.roots, ...simResult.affected]);
    const repaired = new Set();
    const plan = [];
    let step = 1;

    while (remainingDown.size > 0) {
        let bestNode = null;
        let bestUnlock = -1;

        for (const candidate of remainingDown) {
            const testRepaired = new Set([...repaired, candidate]);
            const stillBroken = new Set(simResult.roots.filter(r => !testRepaired.has(r)));
            let frontier = [...stillBroken];
            const visited = new Set(frontier);

            while (frontier.length > 0) {
                const next = [];
                for (const src of frontier) {
                    for (const dst of (DEPENDENCIES[src] || [])) {
                        if (state.shields.has(dst)) continue;
                        if (!visited.has(dst)) {
                            visited.add(dst);
                            next.push(dst);
                        }
                    }
                }
                frontier = next;
            }

            const unlockCount = remainingDown.size - visited.size;
            if (unlockCount > bestUnlock) {
                bestUnlock = unlockCount;
                bestNode = candidate;
            }
        }

        if (!bestNode) break;
        repaired.add(bestNode);
        remainingDown.delete(bestNode);

        const meta = FACILITIES.find(f => f.name === bestNode);
        plan.push({
            step: step++,
            facility: bestNode,
            unlocks: Math.max(1, bestUnlock),
            mttr: meta ? meta.mttr : 2.5,
            remainingCount: remainingDown.size
        });
    }
    return plan;
}

// --- RENDERING ---
function populateSelect() {
    const select = document.getElementById("facilitySelect");
    select.innerHTML = `<option value="">Choose primary facility...</option>`;
    FACILITIES.forEach(f => {
        const opt = document.createElement("option");
        opt.value = f.name;
        opt.textContent = `${FACILITY_ICONS[f.name] || "🏢"} ${f.name} (${f.category})`;
        select.appendChild(opt);
    });
}

function getNodePositions() {
    const tiers = [[], [], [], []];
    FACILITIES.forEach(f => tiers[f.tier].push(f.name));
    const colX = [120, 390, 690, 985];
    const positions = {};

    tiers.forEach((names, tIdx) => {
        const usableH = 410;
        const step = usableH / Math.max(names.length, 1);
        names.forEach((name, i) => {
            positions[name] = {
                x: colX[tIdx],
                y: 36 + step * i + step * 0.45
            };
        });
    });
    return positions;
}

function renderGraph(highlightNode = null) {
    const svg = document.getElementById("dependencySvg");
    const pos = getNodePositions();
    const sim = state.latestSimulation || { roots: [], affected: [], edgesTriggered: [] };
    const rootSet = new Set(sim.roots);
    const affectedSet = new Set(sim.affected);
    const activeEdgeKeys = new Set(sim.edgesTriggered.map(([a, b]) => `${a}->${b}`));

    const upstream = new Set();
    const downstream = new Set();
    if (highlightNode) {
        Object.entries(DEPENDENCIES).forEach(([src, targets]) => {
            if (targets.includes(highlightNode)) upstream.add(src);
        });
        (DEPENDENCIES[highlightNode] || []).forEach(dst => downstream.add(dst));
    }

    let edgesHtml = `<defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="rgba(148,176,214,0.45)" />
        </marker>
        <marker id="arrow-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
        </marker>
    </defs>`;

    Object.entries(DEPENDENCIES).forEach(([src, targets]) => {
        targets.forEach(dst => {
            const a = pos[src];
            const b = pos[dst];
            if (!a || !b) return;
            const key = `${src}->${dst}`;
            const isCascade = activeEdgeKeys.has(key);
            const isRelated = !highlightNode || src === highlightNode || dst === highlightNode;
            const cls = [
                "edge-line",
                isCascade ? "active-cascade" : "",
                !isRelated ? "dimmed" : ""
            ].join(" ").trim();

            const midX = (a.x + b.x) / 2;
            const d = `M ${a.x + 62} ${a.y} C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x - 62} ${b.y}`;
            edgesHtml += `<path class="${cls}" d="${d}" marker-end="url(#${isCascade ? "arrow-red" : "arrow"})" />`;
        });
    });

    const nodesHtml = FACILITIES.map(f => {
        const p = pos[f.name];
        const isFailed = rootSet.has(f.name);
        const isAffected = affectedSet.has(f.name);
        const isShielded = state.shields.has(f.name);
        const isRelated = !highlightNode || f.name === highlightNode || upstream.has(f.name) || downstream.has(f.name);

        const cls = [
            "node-group",
            isFailed ? "failed" : "",
            isAffected ? "affected" : "",
            isShielded ? "shielded" : "",
            !isRelated ? "dimmed" : ""
        ].join(" ").trim();

        const badge = isFailed ? "FAILED" : isAffected ? "AFFECTED" : isShielded ? "SHIELDED" : "ONLINE";

        return `
            <g class="${cls}" transform="translate(${p.x - 62}, ${p.y - 18})"
               onmouseenter="onNodeHover('${f.name}')"
               onmouseleave="onNodeHover(null)"
               onclick="onNodeClick('${f.name}')">
                <rect class="node-rect" width="124" height="36" rx="8" />
                <text class="node-title" x="10" y="16">${FACILITY_ICONS[f.name] || "🏢"} ${f.name.slice(0, 14)}</text>
                <text class="node-sub" x="10" y="29">${badge}</text>
            </g>
        `;
    }).join("");

    svg.innerHTML = edgesHtml + nodesHtml;
}

function renderGrid() {
    const grid = document.getElementById("networkGrid");
    const sim = state.latestSimulation || { roots: [], affected: [] };
    const rootSet = new Set(sim.roots);
    const affectedSet = new Set(sim.affected);

    grid.innerHTML = FACILITIES.map(f => {
        const isFailed = rootSet.has(f.name);
        const isAffected = affectedSet.has(f.name);
        const isShielded = state.shields.has(f.name);
        const cls = [
            "facility-card",
            isFailed ? "failed" : "",
            isAffected ? "affected" : "",
            isShielded ? "shielded" : ""
        ].join(" ").trim();

        const statusText = isFailed ? "FAILED" : isAffected ? "AFFECTED" : "OPERATIONAL";

        return `
            <div class="${cls}" onclick="onNodeClick('${f.name}')">
                <div class="facility-icon">${FACILITY_ICONS[f.name] || "🏢"}</div>
                <h3>${f.name}</h3>
                <p>${f.category}</p>
                <span class="facility-status">${statusText}</span>
                <button type="button" class="shield-btn ${isShielded ? "active" : ""}"
                        onclick="event.stopPropagation(); toggleShield('${f.name}')">
                    ${isShielded ? "🛡 Shielded" : "+ Backup Shield"}
                </button>
            </div>
        `;
    }).join("");
}

function renderCriticality() {
    const ranking = computeCriticality(state.shields);
    const maxScore = Math.max(...ranking.map(r => r.impact_score), 1);
    const container = document.getElementById("criticalList");

    container.innerHTML = ranking.slice(0, 8).map((item, i) => {
        const pct = Math.round((item.impact_score / maxScore) * 100);
        return `
            <div class="critical-item" onclick="quickSimulate('${item.facility}')" style="cursor:pointer">
                <span class="rank">#${i + 1}</span>
                <span class="critical-name">${FACILITY_ICONS[item.facility] || "🏢"} ${item.facility}</span>
                <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
                <span class="score">${item.impact_score}</span>
            </div>
        `;
    }).join("");

    if (ranking.length > 0) {
        document.getElementById("criticalFacility").textContent = ranking[0].facility;
        document.getElementById("criticalScoreLabel").textContent = `Reaches up to ${ranking[0].impact_score} nodes`;
    }
}

function renderSimulation() {
    const container = document.getElementById("simulationResult");
    const sim = state.latestSimulation;

    if (!sim) {
        container.innerHTML = `
            <div class="empty-result">
                <div class="empty-icon">◎</div>
                <h3>Awaiting simulation</h3>
                <p>Select a facility, pick a disaster preset, or click any node in the graph.</p>
            </div>`;
        document.getElementById("recoveryList").innerHTML =
            `<div class="empty-compact">Run a simulation to generate an optimal restoration sequence.</div>`;
        document.getElementById("recoveryChart").innerHTML = "";
        return;
    }

    const unshieldedSim = computeCascade(state.failedRoots, new Set());
    const savedByShields = Math.max(0, unshieldedSim.totalAffected - sim.totalAffected);

    container.innerHTML = `
        <div class="result-summary">
            <h3>⚠ ROOT OUTAGE: ${sim.roots.join(", ") || "All shielded"}</h3>
            <p>
                Cascading impact: <strong>${sim.totalAffected}</strong> affected out of ${FACILITIES.length} facilities
                ${savedByShields > 0 ? `· <strong>${savedByShields}</strong> outages prevented by shields` : ""}
            </p>
        </div>
        ${sim.tiers.map((tierNodes, idx) => `
            <div class="tier-block">
                <div class="tier-label">TIER ${idx + 1} CASCADE</div>
                <div class="affected-grid">
                    ${tierNodes.map(n => `<div class="affected-item">${FACILITY_ICONS[n] || "🏢"} ${n}</div>`).join("")}
                </div>
            </div>
        `).join("")}
    `;

    // Recovery sequencer
    const plan = computeRecoveryPlan(sim);
    const chart = document.getElementById("recoveryChart");
    const list = document.getElementById("recoveryList");

    chart.innerHTML = plan.slice(0, 5).map(step => {
        const restoredPct = Math.round(((FACILITIES.length - step.remainingCount) / FACILITIES.length) * 100);
        return `
            <div class="recovery-bar-row">
                <span style="width:120px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${step.facility}</span>
                <div class="bar-track" style="flex:1"><div class="bar-fill" style="width:${restoredPct}%"></div></div>
                <span style="font-family:'JetBrains Mono',monospace">${restoredPct}%</span>
            </div>
        `;
    }).join("");

    list.innerHTML = plan.map(p => `
        <div class="recovery-item">
            <span class="rank">S${p.step}</span>
            <span class="critical-name">${FACILITY_ICONS[p.facility] || "🏢"} ${p.facility}</span>
            <span class="score">+${p.unlocks} unlocked · ~${p.mttr}h</span>
        </div>
    `).join("");

    document.getElementById("savedCountLabel").textContent = `${savedByShields} saved by shields`;
}

function updateStats() {
    const total = FACILITIES.length;
    const sim = state.latestSimulation || { roots: [], affected: [], totalAffected: 0 };
    const downCount = new Set([...sim.roots, ...sim.affected]).size;
    const operational = Math.max(0, total - downCount);
    const resilience = Math.round((operational / total) * 100);

    document.getElementById("totalFacilities").textContent = total;
    document.getElementById("operationalFacilities").textContent = operational;
    document.getElementById("affectedCount").textContent = sim.totalAffected;
    document.getElementById("resilienceScore").textContent = `${resilience}%`;
    document.getElementById("shieldedCountLabel").textContent = `${state.shields.size} backup shields active`;
}

function renderFaultPills() {
    const bar = document.getElementById("multiSelectBar");
    const row = document.getElementById("faultPills");
    bar.classList.toggle("hidden", !state.multiFault);
    row.innerHTML = state.failedRoots.map(name => `
        <button type="button" class="fault-pill" onclick="removeFault('${name}')">${name} ✕</button>
    `).join("") || `<span style="font-size:11px;color:var(--muted)">None selected</span>`;
}

// --- INTERACTIONS ---
function onNodeHover(name) {
    const el = document.getElementById("hoverTraceText");
    if (!name) {
        el.textContent = "Hover any facility to inspect dependency paths";
    } else {
        const up = Object.entries(DEPENDENCIES).filter(([, t]) => t.includes(name)).map(([s]) => s);
        const down = DEPENDENCIES[name] || [];
        el.textContent = `${name} · Feeds: ${down.length ? down.join(", ") : "None"} · Depends on: ${up.length ? up.join(", ") : "Root"}`;
    }
    renderGraph(name);
}

function onNodeClick(name) {
    if (state.multiFault) {
        if (state.failedRoots.includes(name)) {
            state.failedRoots = state.failedRoots.filter(n => n !== name);
        } else {
            state.failedRoots.push(name);
        }
        renderFaultPills();
        runSimulation();
    } else {
        document.getElementById("facilitySelect").value = name;
        state.failedRoots = [name];
        runSimulation();
    }
}

function quickSimulate(name) {
    state.multiFault = false;
    document.getElementById("multiFaultBtn").textContent = "Multi-Fault: OFF";
    document.getElementById("multiFaultBtn").classList.remove("active");
    document.getElementById("facilitySelect").value = name;
    state.failedRoots = [name];
    renderFaultPills();
    runSimulation();
    document.getElementById("simulation").scrollIntoView({ behavior: "smooth" });
}

function toggleShield(name) {
    if (state.shields.has(name)) {
        state.shields.delete(name);
        showToast(`Removed backup shield from ${name}`);
    } else {
        state.shields.add(name);
        showToast(`Assigned backup shield to ${name}`);
    }
    renderCriticality();
    if (state.failedRoots.length > 0) {
        runSimulation();
    } else {
        refreshViews();
    }
}

function autoShieldTopCritical() {
    const top = computeCriticality(new Set()).slice(0, 2).map(r => r.facility);
    top.forEach(name => state.shields.add(name));
    showToast(`Auto-shielded top 2 critical nodes: ${top.join(", ")}`);
    renderCriticality();
    if (state.failedRoots.length > 0) runSimulation();
    else refreshViews();
}

function clearAllShields() {
    state.shields.clear();
    showToast("Cleared all backup shields");
    renderCriticality();
    if (state.failedRoots.length > 0) runSimulation();
    else refreshViews();
}

function toggleMultiFault() {
    state.multiFault = !state.multiFault;
    const btn = document.getElementById("multiFaultBtn");
    btn.textContent = `Multi-Fault: ${state.multiFault ? "ON" : "OFF"}`;
    btn.classList.toggle("active", state.multiFault);
    renderFaultPills();
}

function removeFault(name) {
    state.failedRoots = state.failedRoots.filter(n => n !== name);
    renderFaultPills();
    if (state.failedRoots.length > 0) runSimulation();
    else resetSimulation();
}

function applyPreset(kind) {
    state.multiFault = true;
    document.getElementById("multiFaultBtn").textContent = "Multi-Fault: ON";
    document.getElementById("multiFaultBtn").classList.add("active");

    if (kind === "cyclone") state.failedRoots = ["Power Station", "Mobile Tower"];
    if (kind === "grid") state.failedRoots = ["Power Station", "Data Centre"];
    if (kind === "flood") state.failedRoots = ["Water Treatment Plant", "Sewage Treatment Plant", "Fuel Depot"];

    renderFaultPills();
    runSimulation();
    showToast(`Loaded ${kind.toUpperCase()} preset`);
}

async function runSimulation() {
    const selected = document.getElementById("facilitySelect").value;
    if (!state.multiFault) {
        if (!selected) {
            showToast("Select a facility first");
            return;
        }
        state.failedRoots = [selected];
    } else if (state.failedRoots.length === 0 && selected) {
        state.failedRoots = [selected];
        renderFaultPills();
    }

    if (state.failedRoots.length === 0) {
        showToast("Add at least one fault node");
        return;
    }

    const btn = document.getElementById("simulateBtn");
    btn.disabled = true;
    btn.textContent = "ANALYSING...";

    try {
        if (state.mode === "api") {
            const res = await fetch(`${API}/api/simulate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    facility: state.failedRoots[0],
                    facilities: state.failedRoots,
                    shields: [...state.shields]
                })
            });
            if (!res.ok) throw new Error("API error");
            const apiData = await res.json();
            const computed = computeCascade(state.failedRoots, state.shields);
            state.latestSimulation = {
                roots: state.failedRoots,
                tiers: computed.tiers,
                affected: apiData.affected || computed.affected,
                totalAffected: apiData.total_affected ?? computed.totalAffected,
                edgesTriggered: computed.edgesTriggered
            };
        } else {
            state.latestSimulation = computeCascade(state.failedRoots, state.shields);
        }
        refreshViews();
    } catch {
        showToast("Flask API unreachable — using local BFS engine");
        state.latestSimulation = computeCascade(state.failedRoots, state.shields);
        refreshViews();
    } finally {
        btn.disabled = false;
        btn.textContent = "⚡ RUN SIMULATION";
    }
}

function resetSimulation() {
    state.failedRoots = [];
    state.latestSimulation = null;
    document.getElementById("facilitySelect").value = "";
    document.getElementById("savedCountLabel").textContent = "0 saved by shields";
    renderFaultPills();
    refreshViews();
}

function refreshViews() {
    updateStats();
    renderGraph();
    renderGrid();
    renderSimulation();
}

function setViewMode(mode) {
    state.viewMode = mode;
    document.getElementById("graphViewBtn").classList.toggle("active", mode === "graph");
    document.getElementById("gridViewBtn").classList.toggle("active", mode === "grid");
    document.getElementById("graphStage").classList.toggle("hidden", mode !== "graph");
    document.getElementById("networkGrid").classList.toggle("hidden", mode !== "grid");
}

function setDataMode(mode) {
    state.mode = mode;
    document.getElementById("localModeBtn").classList.toggle("active", mode === "local");
    document.getElementById("apiModeBtn").classList.toggle("active", mode === "api");
    document.getElementById("modeBadge").textContent = mode === "api" ? "FLASK API" : "LOCAL ENGINE";
    document.getElementById("connectionBadge").textContent = mode === "api" ? "● API :5000" : "● ENGINE READY";
    showToast(`Switched to ${mode === "api" ? "Flask API" : "Offline Sim"} mode`);
}

function exportSitRep() {
    const sim = state.latestSimulation || { roots: [], affected: [], totalAffected: 0 };
    const lines = [
        `# LIFELINE (DIS04) — INCIDENT SITUATION REPORT`,
        `Generated: ${new Date().toISOString()}`,
        `Root Failures: ${sim.roots.join(", ") || "None"}`,
        `Shielded Nodes: ${[...state.shields].join(", ") || "None"}`,
        `Affected Count: ${sim.totalAffected} / ${FACILITIES.length}`,
        `Affected Facilities: ${sim.affected.join(", ") || "None"}`,
        ``,
        `## Optimal Recovery Order`,
        ...computeRecoveryPlan(sim).map(p => `${p.step}. ${p.facility} (+${p.unlocks} unlocked, ~${p.mttr}h)`)
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lifeline-sitrep-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Downloaded SitRep (.md)");
}

function openBackendModal() {
    document.getElementById("backendModal").classList.remove("hidden");
}

function closeBackendModal() {
    document.getElementById("backendModal").classList.add("hidden");
}

function copyScenarioJson() {
    const payload = JSON.stringify({
        failedRoots: state.failedRoots,
        shields: [...state.shields],
        simulation: state.latestSimulation
    }, null, 2);
    navigator.clipboard?.writeText(payload);
    showToast("Scenario JSON copied to clipboard");
}

function toggleMobileNav(force) {
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("drawerBackdrop");
    const open = typeof force === "boolean" ? force : !sidebar.classList.contains("open");
    sidebar.classList.toggle("open", open);
    backdrop.classList.toggle("open", open);
}

function showToast(msg) {
    const container = document.getElementById("toastContainer");
    const div = document.createElement("div");
    div.className = "toast";
    div.textContent = msg;
    container.appendChild(div);
    setTimeout(() => div.remove(), 2800);
}

document.addEventListener("DOMContentLoaded", () => {
    populateSelect();
    renderCriticality();
    refreshViews();
});