const NASA_API_KEY = "JPLwKPkrBHLtbMckbb8j8m9CQmNmpTrzBPFBcbTW";
const PLANETS_URL = "https://solar-system-opendata-proxy.vercel.app/api/planets";
const LAUNCHES_URL = "https://lldev.thespacedevs.com/2.3.0/launches/upcoming/?limit=10";
const AU_KM = 149597870.7;
const EARTH_MASS_KG = 5.972e24;

const ACTIVE_NAV = ["bg-blue-500/10", "text-blue-400"];
const INACTIVE_NAV = ["text-slate-300", "hover:bg-slate-800"];

const PLANET_TYPES = {
    mercury: "Terrestrial",
    venus: "Terrestrial",
    earth: "Terrestrial",
    mars: "Terrestrial",
    jupiter: "Gas Giant",
    saturn: "Gas Giant",
    uranus: "Ice Giant",
    neptune: "Ice Giant"
};

const TYPE_BADGES = {
    Terrestrial: "bg-orange-500/50 text-orange-200",
    "Gas Giant": "bg-yellow-500/50 text-yellow-200",
    "Ice Giant": "bg-blue-500/50 text-blue-200"
};

let planetsData = [];
let currentApod = null;

function byId(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = byId(id);
    if (element) element.textContent = value;
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function isMissing(value) {
    return value === null || value === undefined || !Number.isFinite(Number(value));
}

function formatValue(value, { digits = 2, unit = "", divisor = 1 } = {}) {
    if (isMissing(value)) return "N/A";
    const scaled = Number(value) / divisor;
    return `${scaled.toLocaleString("en-US", { maximumFractionDigits: digits })}${unit}`;
}

function formatScientific(measure, valueKey, exponentKey, unit) {
    if (!measure) return "N/A";
    return `${formatValue(measure[valueKey])} \u00d7 10^${measure[exponentKey]} ${unit}`;
}

function formatPeriod(days) {
    if (isMissing(days)) return "N/A";
    if (days >= 730) return formatValue(days, { digits: 1, divisor: 365.25, unit: " years" });
    return formatValue(days, { digits: 1, unit: " days" });
}

function formatDate(dateString, options) {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "N/A";
    return date.toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
}

function formatLongDate(dateString) {
    return formatDate(dateString, { year: "numeric", month: "long", day: "numeric" });
}

function formatShortDate(dateString) {
    return formatDate(dateString, { year: "numeric", month: "short", day: "numeric" });
}

function formatTime(dateString) {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "TBD";
    const time = date.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC"
    });
    return `${time} UTC`;
}

function showSection(name) {
    document.querySelectorAll(".app-section").forEach((section) => {
        section.classList.toggle("hidden", section.dataset.section !== name);
    });
    document.querySelectorAll(".nav-link").forEach((link) => {
        const isActive = link.dataset.section === name;
        link.classList.add(...(isActive ? ACTIVE_NAV : INACTIVE_NAV));
        link.classList.remove(...(isActive ? INACTIVE_NAV : ACTIVE_NAV));
    });
}

function setupNavigation() {
    document.querySelectorAll(".nav-link").forEach((link) => {
        link.addEventListener("click", (event) => {
            event.preventDefault();
            showSection(link.dataset.section);
        });
    });
}

function syncDateLabel(date) {
    const input = byId("apod-date-input");
    if (!input) return;
    input.value = date;
    const label = input.nextElementSibling;
    if (label) label.textContent = formatShortDate(date);
}

function setApodLoading(isLoading) {
    const loading = byId("apod-loading");
    const image = byId("apod-image");
    if (loading) loading.classList.toggle("hidden", !isLoading);
    if (isLoading) {
        if (image) image.classList.add("hidden");
        const video = byId("apod-video");
        if (video) video.remove();
    }
}

function renderApodMedia(data) {
    const container = byId("apod-image-container");
    const image = byId("apod-image");
    if (!image) return;
    if (data.media_type === "image" && data.url) {
        image.src = data.url;
        image.alt = data.title || "Astronomy Picture of the Day";
        image.classList.remove("hidden");
        return;
    }
    image.classList.add("hidden");
    if (data.media_type === "video" && data.url && container) {
        const frame = document.createElement("iframe");
        frame.id = "apod-video";
        frame.src = data.url;
        frame.allowFullscreen = true;
        frame.className = "relative z-10 w-full h-full";
        container.appendChild(frame);
    }
}

function showApodError(error) {
    const rateLimited = String(error.message).includes("429");
    setText("apod-title", "Image unavailable");
    setText(
        "apod-explanation",
        rateLimited
            ? "NASA's demo key hit its rate limit. Add your own free API key from api.nasa.gov and try again."
            : "Couldn't load the image. Please try another date or try again later."
    );
}

async function getSpaceImage(date = "") {
    setApodLoading(true);
    try {
        const dateQuery = date ? `&date=${date}` : "";
        const response = await fetch(
            `https://api.nasa.gov/planetary/apod?api_key=${NASA_API_KEY}${dateQuery}`
        );
        if (!response.ok) {
            throw new Error(`NASA API Error: ${response.status}`);
        }
        const data = await response.json();
        currentApod = data;
        renderApodMedia(data);
        setText("apod-title", data.title || "");
        setText("apod-explanation", data.explanation || "");
        setText("apod-date", `Astronomy Picture of the Day - ${formatLongDate(data.date)}`);
        const detail = byId("apod-date-detail");
        if (detail) {
            detail.innerHTML = `<i class="far fa-calendar mr-2"></i>${escapeHtml(data.date)}`;
        }
        setText("apod-date-info", data.date);
        setText("apod-media-type", data.media_type === "video" ? "Video" : "Image");
        setText(
            "apod-copyright",
            data.copyright
                ? `\u00a9 ${data.copyright.replace(/\s+/g, " ").trim()}`
                : "Image credit: NASA"
        );
        syncDateLabel(data.date);
    } catch (error) {
        console.log("NASA Error:", error);
        showApodError(error);
    } finally {
        setApodLoading(false);
    }
}

function setupApodControls() {
    const input = byId("apod-date-input");
    const loadBtn = byId("load-date-btn");
    const todayBtn = byId("today-apod-btn");
    const fullResBtn = document.querySelector("#apod-image-container button");

    if (input) {
        input.max = new Date().toISOString().split("T")[0];
        input.addEventListener("change", () => {
            if (input.value) syncDateLabel(input.value);
        });
    }
    if (loadBtn && input) {
        loadBtn.addEventListener("click", () => {
            if (input.value) getSpaceImage(input.value);
        });
    }
    if (todayBtn) {
        todayBtn.addEventListener("click", () => getSpaceImage());
    }
    if (fullResBtn) {
        fullResBtn.addEventListener("click", () => {
            const link = currentApod && (currentApod.hdurl || currentApod.url);
            if (link) window.open(link, "_blank", "noopener");
        });
    }
}

function statusClasses(abbrev) {
    if (abbrev === "Go") return "bg-green-500/90 text-white";
    if (abbrev === "TBC" || abbrev === "TBD") return "bg-yellow-500/90 text-white";
    return "bg-blue-500/90 text-white";
}

function launchImage(launch) {
    if (typeof launch.image === "string") return launch.image;
    return launch.image?.image_url || "";
}

function launchInfo(launch) {
    return {
        name: launch.name || "Unnamed launch",
        status: launch.status?.abbrev || "TBD",
        provider: launch.launch_service_provider?.name || "Unknown",
        rocket: launch.rocket?.configuration?.name || "TBD",
        location: launch.pad?.location?.name || launch.pad?.name || "TBD",
        country: launch.pad?.country?.alpha_3_code || launch.pad?.country?.name || "TBD",
        description: launch.mission?.description || "No mission description available yet.",
        date: formatLongDate(launch.net),
        shortDate: formatShortDate(launch.net),
        time: formatTime(launch.net),
        image: launchImage(launch)
    };
}

function daysUntil(dateString) {
    const diff = new Date(dateString).getTime() - Date.now();
    if (Number.isNaN(diff)) return "N/A";
    return Math.max(0, Math.ceil(diff / 86400000));
}

function renderFeaturedLaunch(launch) {
    const container = byId("featured-launch");
    if (!container) return;
    const info = launchInfo(launch);
    const picture = info.image
        ? `<img src="${escapeHtml(info.image)}" alt="${escapeHtml(info.name)}" class="w-full h-full min-h-[400px] object-cover" />`
        : `<div class="flex items-center justify-center h-full min-h-[400px] bg-slate-800"><i class="fas fa-rocket text-9xl text-slate-700/50"></i></div>`;
    container.innerHTML = `
        <div class="relative bg-slate-800/30 border border-slate-700 rounded-3xl overflow-hidden group hover:border-blue-500/50 transition-all">
            <div class="absolute inset-0 bg-linear-to-r from-blue-500/10 via-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div class="relative grid grid-cols-1 lg:grid-cols-2 gap-6 p-8">
                <div class="flex flex-col justify-between">
                    <div>
                        <div class="flex items-center gap-3 mb-4">
                            <span class="px-4 py-1.5 bg-blue-500/20 text-blue-400 rounded-full text-sm font-semibold flex items-center gap-2">
                                <i class="fas fa-star"></i>
                                Featured Launch
                            </span>
                            <span class="px-4 py-1.5 ${statusClasses(info.status)} rounded-full text-sm font-semibold">${escapeHtml(info.status)}</span>
                        </div>
                        <h3 class="text-3xl font-bold mb-3 leading-tight">${escapeHtml(info.name)}</h3>
                        <div class="flex flex-col xl:flex-row xl:items-center gap-4 mb-6 text-slate-400">
                            <div class="flex items-center gap-2">
                                <i class="fas fa-building"></i>
                                <span>${escapeHtml(info.provider)}</span>
                            </div>
                            <div class="flex items-center gap-2">
                                <i class="fas fa-rocket"></i>
                                <span>${escapeHtml(info.rocket)}</span>
                            </div>
                        </div>
                        <div class="inline-flex items-center gap-3 px-6 py-3 bg-linear-to-r from-blue-500/20 to-purple-500/20 rounded-xl mb-6">
                            <i class="fas fa-clock text-2xl text-blue-400"></i>
                            <div>
                                <p class="text-2xl font-bold text-blue-400">${daysUntil(launch.net)}</p>
                                <p class="text-xs text-slate-400">Days Until Launch</p>
                            </div>
                        </div>
                        <div class="grid xl:grid-cols-2 gap-4 mb-6">
                            <div class="bg-slate-900/50 rounded-xl p-4">
                                <p class="text-xs text-slate-400 mb-1 flex items-center gap-2"><i class="fas fa-calendar"></i>Launch Date</p>
                                <p class="font-semibold">${escapeHtml(info.date)}</p>
                            </div>
                            <div class="bg-slate-900/50 rounded-xl p-4">
                                <p class="text-xs text-slate-400 mb-1 flex items-center gap-2"><i class="fas fa-clock"></i>Launch Time</p>
                                <p class="font-semibold">${escapeHtml(info.time)}</p>
                            </div>
                            <div class="bg-slate-900/50 rounded-xl p-4">
                                <p class="text-xs text-slate-400 mb-1 flex items-center gap-2"><i class="fas fa-map-marker-alt"></i>Location</p>
                                <p class="font-semibold text-sm">${escapeHtml(info.location)}</p>
                            </div>
                            <div class="bg-slate-900/50 rounded-xl p-4">
                                <p class="text-xs text-slate-400 mb-1 flex items-center gap-2"><i class="fas fa-globe"></i>Country</p>
                                <p class="font-semibold">${escapeHtml(info.country)}</p>
                            </div>
                        </div>
                        <p class="text-slate-300 leading-relaxed mb-6">${escapeHtml(info.description)}</p>
                    </div>
                    <div class="flex flex-col md:flex-row gap-3">
                        <button class="flex-1 self-start md:self-center px-6 py-3 bg-blue-500 rounded-xl hover:bg-blue-600 transition-colors font-semibold flex items-center justify-center gap-2">
                            <i class="fas fa-info-circle"></i>
                            View Full Details
                        </button>
                        <div class="icons self-end md:self-center">
                            <button class="px-4 py-3 bg-slate-700 rounded-xl hover:bg-slate-600 transition-colors"><i class="far fa-heart"></i></button>
                            <button class="px-4 py-3 bg-slate-700 rounded-xl hover:bg-slate-600 transition-colors"><i class="fas fa-bell"></i></button>
                        </div>
                    </div>
                </div>
                <div class="relative">
                    <div class="relative h-full min-h-[400px] rounded-2xl overflow-hidden bg-slate-900/50">
                        ${picture}
                        <div class="absolute inset-0 bg-linear-to-t from-slate-900 via-transparent to-transparent"></div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function launchCard(launch) {
    const info = launchInfo(launch);
    const picture = info.image
        ? `<img src="${escapeHtml(info.image)}" alt="${escapeHtml(info.name)}" loading="lazy" class="w-full h-full object-cover" />`
        : `<i class="fas fa-space-shuttle text-5xl text-slate-700"></i>`;
    return `
        <div class="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden hover:border-blue-500/30 transition-all group cursor-pointer">
            <div class="relative h-48 bg-slate-900/50 flex items-center justify-center">
                ${picture}
                <div class="absolute top-3 right-3">
                    <span class="px-3 py-1 ${statusClasses(info.status)} backdrop-blur-sm rounded-full text-xs font-semibold">${escapeHtml(info.status)}</span>
                </div>
            </div>
            <div class="p-5">
                <div class="mb-3">
                    <h4 class="font-bold text-lg mb-2 line-clamp-2 group-hover:text-blue-400 transition-colors">${escapeHtml(info.name)}</h4>
                    <p class="text-sm text-slate-400 flex items-center gap-2">
                        <i class="fas fa-building text-xs"></i>
                        ${escapeHtml(info.provider)}
                    </p>
                </div>
                <div class="space-y-2 mb-4">
                    <div class="flex items-center gap-2 text-sm">
                        <i class="fas fa-calendar text-slate-500 w-4"></i>
                        <span class="text-slate-300">${escapeHtml(info.shortDate)}</span>
                    </div>
                    <div class="flex items-center gap-2 text-sm">
                        <i class="fas fa-clock text-slate-500 w-4"></i>
                        <span class="text-slate-300">${escapeHtml(info.time)}</span>
                    </div>
                    <div class="flex items-center gap-2 text-sm">
                        <i class="fas fa-rocket text-slate-500 w-4"></i>
                        <span class="text-slate-300">${escapeHtml(info.rocket)}</span>
                    </div>
                    <div class="flex items-center gap-2 text-sm">
                        <i class="fas fa-map-marker-alt text-slate-500 w-4"></i>
                        <span class="text-slate-300 line-clamp-1">${escapeHtml(info.location)}</span>
                    </div>
                </div>
                <div class="flex items-center gap-2 pt-4 border-t border-slate-700">
                    <button class="flex-1 px-4 py-2 bg-slate-700 rounded-lg hover:bg-slate-600 transition-colors text-sm font-semibold">Details</button>
                    <button class="px-3 py-2 bg-slate-700 rounded-lg hover:bg-slate-600 transition-colors"><i class="far fa-heart"></i></button>
                </div>
            </div>
        </div>
    `;
}

async function getLaunches() {
    try {
        const response = await fetch(LAUNCHES_URL);
        if (!response.ok) {
            throw new Error(`Launches API Error: ${response.status}`);
        }
        const data = await response.json();
        const launches = data.results || [];
        console.log("Launches Data:", launches);
        setText("launches-count", `${launches.length} Launches`);
        setText("launches-count-mobile", String(launches.length));
        if (launches.length === 0) return;
        renderFeaturedLaunch(launches[0]);
        const grid = byId("launches-grid");
        if (grid) grid.innerHTML = launches.slice(1).map(launchCard).join("");
    } catch (error) {
        console.log("Launches Error:", error);
        const grid = byId("launches-grid");
        if (grid) {
            grid.innerHTML = `<p class="text-slate-400 col-span-full">Couldn't load launches. Please try again later.</p>`;
        }
    }
}

function planetId(planet) {
    return String(planet.englishName || planet.name || "").toLowerCase();
}

function planetColor(id) {
    const card = document.querySelector(`.planet-card[data-planet-id="${id}"]`);
    const color = card ? card.style.getPropertyValue("--planet-color").trim() : "";
    return color || "#64748b";
}

function massInEarths(planet) {
    if (!planet.mass) return null;
    return (planet.mass.massValue * 10 ** planet.mass.massExponent) / EARTH_MASS_KG;
}

function renderPlanetFacts(planet) {
    const list = byId("planet-facts");
    if (!list) return;
    const moons = Array.isArray(planet.moons) ? planet.moons.length : 0;
    const facts = [
        `Orbits the Sun every ${formatPeriod(planet.sideralOrbit)}`,
        `Has ${moons} known ${moons === 1 ? "moon" : "moons"}`,
        `Surface gravity is ${formatValue(planet.gravity, { unit: " m/s\u00b2" })}`,
        isMissing(planet.avgTemp)
            ? "Average temperature is unknown"
            : `Average temperature is ${formatValue(planet.avgTemp - 273.15, { digits: 0, unit: "\u00b0C" })}`
    ];
    list.innerHTML = facts
        .map(
            (fact) => `
                <li class="flex items-start">
                    <i class="fas fa-check text-green-400 mt-1 mr-2"></i>
                    <span class="text-slate-300">${escapeHtml(fact)}</span>
                </li>`
        )
        .join("");
}

function renderPlanetDetail(planet) {
    const id = planetId(planet);
    const moons = Array.isArray(planet.moons) ? planet.moons.length : 0;
    const image = byId("planet-detail-image");
    if (image) {
        image.src = `./assets/images/${id}.png`;
        image.alt = `${planet.englishName} planet`;
    }
    setText("planet-detail-name", planet.englishName);
    setText(
        "planet-detail-description",
        `${planet.englishName} is a ${(PLANET_TYPES[id] || "planet").toLowerCase()} planet that orbits the Sun at an average distance of ${formatValue(planet.semimajorAxis, { divisor: AU_KM })} AU. It completes one orbit in ${formatPeriod(planet.sideralOrbit)} and has ${moons} known ${moons === 1 ? "moon" : "moons"}.`
    );
    setText("planet-distance", formatValue(planet.semimajorAxis, { divisor: 1e6, digits: 1, unit: "M km" }));
    setText("planet-radius", formatValue(planet.meanRadius, { unit: " km" }));
    setText("planet-mass", formatScientific(planet.mass, "massValue", "massExponent", "kg"));
    setText("planet-density", formatValue(planet.density, { unit: " g/cm\u00b3" }));
    setText("planet-orbital-period", formatPeriod(planet.sideralOrbit));
    setText("planet-rotation", formatValue(Math.abs(planet.sideralRotation), { unit: " hours" }));
    setText("planet-moons", String(moons));
    setText("planet-gravity", formatValue(planet.gravity, { unit: " m/s\u00b2" }));
    setText("planet-discoverer", planet.discoveredBy || "Known since antiquity");
    setText("planet-discovery-date", planet.discoveryDate || "Ancient times");
    setText("planet-body-type", planet.bodyType || "Planet");
    setText("planet-volume", formatScientific(planet.vol, "volValue", "volExponent", "km\u00b3"));
    setText("planet-perihelion", formatValue(planet.perihelion, { divisor: 1e6, digits: 1, unit: "M km" }));
    setText("planet-aphelion", formatValue(planet.aphelion, { divisor: 1e6, digits: 1, unit: "M km" }));
    setText("planet-eccentricity", formatValue(planet.eccentricity, { digits: 4 }));
    setText("planet-inclination", formatValue(planet.inclination, { unit: "\u00b0" }));
    setText("planet-axial-tilt", formatValue(planet.axialTilt, { unit: "\u00b0" }));
    setText(
        "planet-temp",
        isMissing(planet.avgTemp) ? "N/A" : formatValue(planet.avgTemp - 273.15, { digits: 0, unit: "\u00b0C" })
    );
    setText("planet-escape", formatValue(planet.escape, { divisor: 1000, unit: " km/s" }));
    renderPlanetFacts(planet);
}

function renderPlanetCards(planets) {
    planets.forEach((planet) => {
        const card = document.querySelector(`.planet-card[data-planet-id="${planetId(planet)}"]`);
        const distance = card ? card.querySelector("p") : null;
        if (distance) {
            distance.textContent = `${formatValue(planet.semimajorAxis, { divisor: AU_KM })} AU`;
        }
    });
}

function renderComparisonTable(planets) {
    const tbody = byId("planet-comparison-tbody");
    if (!tbody) return;
    const cell = "px-4 md:px-6 py-3 md:py-4 text-slate-300 text-sm md:text-base whitespace-nowrap";
    tbody.innerHTML = planets
        .map((planet) => {
            const id = planetId(planet);
            const type = PLANET_TYPES[id] || "Planet";
            const badge = TYPE_BADGES[type] || TYPE_BADGES.Terrestrial;
            const moons = Array.isArray(planet.moons) ? planet.moons.length : 0;
            return `
                <tr class="hover:bg-slate-800/30 transition-colors">
                    <td class="px-4 md:px-6 py-3 md:py-4 sticky left-0 bg-slate-800 z-10">
                        <div class="flex items-center space-x-2 md:space-x-3">
                            <div class="w-6 h-6 md:w-8 md:h-8 rounded-full flex-shrink-0" style="background-color: ${planetColor(id)}"></div>
                            <span class="font-semibold text-sm md:text-base whitespace-nowrap">${escapeHtml(planet.englishName)}</span>
                        </div>
                    </td>
                    <td class="${cell}">${formatValue(planet.semimajorAxis, { divisor: AU_KM })}</td>
                    <td class="${cell}">${isMissing(planet.meanRadius) ? "N/A" : formatValue(planet.meanRadius * 2, { digits: 0 })}</td>
                    <td class="${cell}">${isMissing(massInEarths(planet)) ? "N/A" : formatValue(massInEarths(planet), { digits: 3 })}</td>
                    <td class="${cell}">${formatPeriod(planet.sideralOrbit)}</td>
                    <td class="${cell}">${moons}</td>
                    <td class="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap">
                        <span class="px-2 py-1 rounded text-xs ${badge}">${escapeHtml(type)}</span>
                    </td>
                </tr>`;
        })
        .join("");
}

function setupPlanetCards() {
    const grid = byId("planets-grid");
    if (!grid) return;
    grid.addEventListener("click", (event) => {
        const card = event.target.closest(".planet-card");
        if (!card) return;
        const planet = planetsData.find((item) => planetId(item) === card.dataset.planetId);
        if (planet) renderPlanetDetail(planet);
    });
}

async function getPlanets() {
    try {
        const response = await fetch(PLANETS_URL);
        if (!response.ok) {
            throw new Error(`Planets API Error: ${response.status}`);
        }
        const data = await response.json();
        const bodies = Array.isArray(data) ? data : data.bodies || [];
        planetsData = bodies
            .filter((body) => body.isPlanet)
            .sort((a, b) => a.semimajorAxis - b.semimajorAxis);
        console.log("Planets Data:", planetsData);
        if (planetsData.length === 0) return;
        renderPlanetCards(planetsData);
        renderComparisonTable(planetsData);
        const earth = planetsData.find((planet) => planetId(planet) === "earth");
        renderPlanetDetail(earth || planetsData[0]);
    } catch (error) {
        console.log("Planets Error:", error);
    }
}

setupNavigation();
setupApodControls();
setupPlanetCards();
getSpaceImage();
getLaunches();
getPlanets();