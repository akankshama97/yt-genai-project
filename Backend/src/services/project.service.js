const net = require("net");

const FETCH_TIMEOUT_MS = 7000;
const MAX_HTML_BYTES = 250 * 1024;
const MAX_README_CHARS = 6000;
const MAX_PROJECT_LINKS = 5;

const KNOWN_TECH_PATTERNS = [
    { name: "React", regex: /\breact\b|react-dom|__react|reactroot/i },
    { name: "Next.js", regex: /\bnext\.js\b|\bnextjs\b|__next_data__|\/_next\//i },
    { name: "Vue.js", regex: /\bvue\b|__vue__|data-v-/i },
    { name: "Angular", regex: /\bangular\b|ng-version|ng-app/i },
    { name: "Vite", regex: /\bvite\b|@vite/i },
    { name: "TypeScript", regex: /\btypescript\b|\.tsx?\b/i },
    { name: "JavaScript", regex: /\bjavascript\b|ecmascript|\bjs\b/i },
    { name: "Tailwind CSS", regex: /tailwindcss|tailwind/i },
    { name: "Bootstrap", regex: /bootstrap/i },
    { name: "Node.js", regex: /\bnode\.?js\b|\bexpress\b/i },
    { name: "Express.js", regex: /\bexpress\b/i },
    { name: "MongoDB", regex: /\bmongodb\b|\bmongoose\b/i },
    { name: "PostgreSQL", regex: /\bpostgres(?:ql)?\b|\bpg\b/i },
    { name: "MySQL", regex: /\bmysql\b/i },
    { name: "Firebase", regex: /\bfirebase\b|firestore/i },
    { name: "Supabase", regex: /\bsupabase\b/i },
    { name: "Redis", regex: /\bredis\b/i },
    { name: "GraphQL", regex: /\bgraphql\b|apollo/i },
    { name: "Socket.io", regex: /socket\.io|websocket/i },
    { name: "JWT", regex: /\bjsonwebtoken\b|\bjwt\b/i },
    { name: "Docker", regex: /\bdocker\b|dockerfile/i },
    { name: "Python", regex: /\bpython\b|requirements\.txt|\.py\b/i },
    { name: "Django", regex: /\bdjango\b/i },
    { name: "Flask", regex: /\bflask\b/i },
    { name: "FastAPI", regex: /\bfastapi\b/i },
    { name: "Java", regex: /\bjava\b|pom\.xml|build\.gradle/i },
    { name: "Spring Boot", regex: /spring[\s-]?boot/i },
    { name: "Stripe", regex: /\bstripe\b/i },
    { name: "Redux", regex: /\bredux\b/i },
    { name: "Prisma", regex: /\bprisma\b/i },
    { name: "Gemini / AI", regex: /@google\/genai|openai|gemini|langchain/i },
    { name: "Vercel", regex: /vercel\.app|\bvercel\b/i },
    { name: "Netlify", regex: /netlify\.app|\bnetlify\b/i },
];

function isBlockedHostname(hostname) {
    if (!hostname) return true;
    const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");

    if (
        host === "localhost" ||
        host.endsWith(".localhost") ||
        host.endsWith(".local") ||
        host.endsWith(".internal") ||
        host === "metadata.google.internal"
    ) {
        return true;
    }

    const ipVersion = net.isIP(host);
    if (ipVersion === 4) {
        const parts = host.split(".").map(Number);
        const [a, b] = parts;
        if (a === 10 || a === 127 || a === 0) return true;
        if (a === 169 && b === 254) return true;
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && b === 168) return true;
        if (a >= 224) return true;
    } else if (ipVersion === 6) {
        if (
            host === "::1" ||
            host === "::" ||
            host.startsWith("fc") ||
            host.startsWith("fd") ||
            host.startsWith("fe80")
        ) {
            return true;
        }
    }

    return false;
}

function normalizeUrl(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) return null;

    const withProtocol = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;

    try {
        const parsed = new URL(withProtocol);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            return null;
        }
        if (isBlockedHostname(parsed.hostname)) {
            return null;
        }
        return parsed.toString();
    } catch {
        return null;
    }
}

function parseProjectLinks(input) {
    if (!input) return [];
    const items = Array.isArray(input)
        ? input
        : String(input).split(/[\n,;]+/);

    const seen = new Set();
    const valid = [];

    for (const item of items) {
        const url = normalizeUrl(item);
        if (url && !seen.has(url)) {
            seen.add(url);
            valid.push(url);
            if (valid.length >= MAX_PROJECT_LINKS) break;
        }
    }

    return valid;
}

function parseGitHubRepoUrl(urlString) {
    try {
        const parsed = new URL(urlString);
        const host = parsed.hostname.toLowerCase();
        if (host !== "github.com" && host !== "www.github.com") {
            return null;
        }

        const segments = parsed.pathname
            .split("/")
            .map((s) => s.trim())
            .filter(Boolean);

        if (segments.length < 2) return null;

        const owner = segments[0];
        const repo = segments[1].replace(/\.git$/i, "");

        // Ignore non-repo paths
        const ignoredOwners = new Set([
            "settings",
            "explore",
            "topics",
            "features",
            "pricing",
            "notifications",
            "marketplace",
            "orgs",
        ]);
        if (ignoredOwners.has(owner.toLowerCase()) || !repo) {
            return null;
        }

        return { owner, repo };
    } catch {
        return null;
    }
}

function detectTechStackFromText(text) {
    if (!text) return [];
    const found = [];
    for (const entry of KNOWN_TECH_PATTERNS) {
        if (entry.regex.test(text)) {
            found.push(entry.name);
        }
    }
    return [...new Set(found)];
}

function stripHtmlToText(html) {
    return String(html || "")
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
        .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/\s+/g, " ")
        .trim();
}

function extractTagContent(html, tag) {
    const match = String(html || "").match(
        new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i")
    );
    return match ? stripHtmlToText(match[1]) : "";
}

function extractMetaDescription(html) {
    const match = String(html || "").match(
        /<meta[^>]+name=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["']/i
    );
    if (match) return stripHtmlToText(match[1]);

    const reverse = String(html || "").match(
        /<meta[^>]+content=["']([^"']+)["'][^>]+name=["'](?:description|og:description)["']/i
    );
    if (reverse) return stripHtmlToText(reverse[1]);

    const ogMatch = String(html || "").match(
        /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i
    );
    return ogMatch ? stripHtmlToText(ogMatch[1]) : "";
}

function extractHeadings(html) {
    const headings = [];
    const regex = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
    let match;
    while ((match = regex.exec(html)) !== null && headings.length < 10) {
        const clean = stripHtmlToText(match[1]);
        if (clean && clean.length >= 3 && clean.length <= 140) {
            headings.push(clean);
        }
    }
    return headings;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = FETCH_TIMEOUT_MS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, {
            ...options,
            signal: controller.signal,
            redirect: "follow",
        });
    } finally {
        clearTimeout(timer);
    }
}

function getGitHubHeaders(accept = "application/vnd.github+json") {
    const headers = {
        Accept: accept,
        "User-Agent": "InterviewPrep-AI-Analyzer",
    };
    if (process.env.GITHUB_TOKEN) {
        headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }
    return headers;
}

async function fetchGitHubProject(url, owner, repo) {
    const baseContext = {
        url,
        type: "github",
        name: `${owner}/${repo}`,
        description: "",
        languages: [],
        topics: [],
        techStack: [],
        fileTree: [],
        readmeSnippet: "",
        stars: 0,
        fetchedOk: false,
        note: "",
    };

    try {
        const [repoRes, langRes, contentsRes, readmeRes] = await Promise.allSettled([
            fetchWithTimeout(`https://api.github.com/repos/${owner}/${repo}`, {
                headers: getGitHubHeaders(),
            }),
            fetchWithTimeout(`https://api.github.com/repos/${owner}/${repo}/languages`, {
                headers: getGitHubHeaders(),
            }),
            fetchWithTimeout(`https://api.github.com/repos/${owner}/${repo}/contents`, {
                headers: getGitHubHeaders(),
            }),
            fetchWithTimeout(`https://api.github.com/repos/${owner}/${repo}/readme`, {
                headers: getGitHubHeaders("application/vnd.github.raw+json"),
            }),
        ]);

        if (repoRes.status === "fulfilled" && repoRes.value.ok) {
            const repoData = await repoRes.value.json();
            baseContext.name = repoData.full_name || baseContext.name;
            baseContext.description = repoData.description || "";
            baseContext.topics = Array.isArray(repoData.topics) ? repoData.topics.slice(0, 12) : [];
            baseContext.stars = Number(repoData.stargazers_count) || 0;
            if (repoData.language) {
                baseContext.languages.push(repoData.language);
            }
            baseContext.fetchedOk = true;
        } else if (repoRes.status === "fulfilled" && repoRes.value.status === 404) {
            baseContext.note = "Repository not found or is private. Questions are based on the repository URL.";
            return baseContext;
        } else if (repoRes.status === "fulfilled" && repoRes.value.status === 403) {
            baseContext.note = "GitHub API rate limit reached. Questions are inferred from the repository URL.";
        }

        if (langRes.status === "fulfilled" && langRes.value.ok) {
            const langObj = await langRes.value.json();
            if (langObj && typeof langObj === "object") {
                baseContext.languages = Object.keys(langObj).slice(0, 8);
            }
        }

        let packageJsonUrl = null;
        if (contentsRes.status === "fulfilled" && contentsRes.value.ok) {
            const contents = await contentsRes.value.json();
            if (Array.isArray(contents)) {
                baseContext.fileTree = contents
                    .slice(0, 30)
                    .map((item) => (item.type === "dir" ? `${item.name}/` : item.name));

                const pkg = contents.find(
                    (item) => item.type === "file" && item.name === "package.json" && item.download_url
                );
                if (pkg) {
                    packageJsonUrl = pkg.download_url;
                }
            }
        }

        let depsList = [];
        if (packageJsonUrl) {
            try {
                const pkgRes = await fetchWithTimeout(packageJsonUrl, {
                    headers: { "User-Agent": "InterviewPrep-AI-Analyzer" },
                }, 4000);
                if (pkgRes.ok) {
                    const pkgJson = await pkgRes.json();
                    depsList = [
                        ...Object.keys(pkgJson.dependencies || {}),
                        ...Object.keys(pkgJson.devDependencies || {}),
                    ].slice(0, 30);
                    if (!baseContext.description && pkgJson.description) {
                        baseContext.description = pkgJson.description;
                    }
                }
            } catch {
                // optional enrichment
            }
        }

        if (readmeRes.status === "fulfilled" && readmeRes.value.ok) {
            const readmeText = await readmeRes.value.text();
            baseContext.readmeSnippet = readmeText
                .replace(/\r\n/g, "\n")
                .slice(0, MAX_README_CHARS);
            baseContext.fetchedOk = true;
        }

        const combinedSignal = [
            baseContext.name,
            baseContext.description,
            baseContext.languages.join(" "),
            baseContext.topics.join(" "),
            baseContext.fileTree.join(" "),
            depsList.join(" "),
            baseContext.readmeSnippet.slice(0, 3000),
        ].join(" ");

        const detected = detectTechStackFromText(combinedSignal);
        baseContext.techStack = [
            ...new Set([...baseContext.languages, ...detected]),
        ].slice(0, 14);

        if (depsList.length && !baseContext.readmeSnippet.includes("Dependencies:")) {
            baseContext.readmeSnippet =
                `Key package.json dependencies: ${depsList.slice(0, 20).join(", ")}\n\n${baseContext.readmeSnippet}`.slice(
                    0,
                    MAX_README_CHARS
                );
        }

        if (!baseContext.fetchedOk && !baseContext.note) {
            baseContext.note = "Could not fetch full repository details. Questions are based on the repository name and available context.";
        }

        return baseContext;
    } catch (error) {
        baseContext.note = `Unable to fetch GitHub repository details (${error?.name === "AbortError" ? "timeout" : "network error"}). Questions are generated from the URL and context.`;
        return baseContext;
    }
}

async function fetchWebsiteProject(url) {
    let domainName = url;
    try {
        domainName = new URL(url).hostname.replace(/^www\./i, "");
    } catch {
        // ignore
    }

    const context = {
        url,
        type: "website",
        name: domainName,
        description: "",
        languages: [],
        topics: [],
        techStack: detectTechStackFromText(url),
        fileTree: [],
        readmeSnippet: "",
        stars: 0,
        fetchedOk: false,
        note: "",
    };

    try {
        const res = await fetchWithTimeout(url, {
            headers: {
                "User-Agent": "Mozilla/5.0 (compatible; InterviewPrepBot/1.0)",
                Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
            },
        });

        if (!res.ok) {
            context.note = `Website responded with status ${res.status}. Questions are inferred from the URL and project details.`;
            return context;
        }

        const rawText = (await res.text()).slice(0, MAX_HTML_BYTES);
        const title = extractTagContent(rawText, "title");
        const metaDesc = extractMetaDescription(rawText);
        const headings = extractHeadings(rawText);
        const bodyText = stripHtmlToText(rawText).slice(0, 3500);

        if (title) context.name = title.slice(0, 120);
        context.description = metaDesc || headings.slice(0, 2).join(" — ") || "";
        context.techStack = detectTechStackFromText(`${url} ${rawText.slice(0, 50000)}`).slice(0, 12);
        context.readmeSnippet = [
            title ? `Page Title: ${title}` : "",
            metaDesc ? `Description: ${metaDesc}` : "",
            headings.length ? `Key Sections: ${headings.join(" | ")}` : "",
            bodyText ? `Visible Content Excerpt: ${bodyText.slice(0, 2200)}` : "",
        ]
            .filter(Boolean)
            .join("\n");
        context.fetchedOk = true;
        return context;
    } catch (error) {
        context.note = `Could not directly fetch the live link (${error?.name === "AbortError" ? "timeout" : "network restriction"}). Questions are inferred from the URL and available details.`;
        return context;
    }
}

async function fetchProjectContext(rawUrl) {
    const normalized = normalizeUrl(rawUrl);
    if (!normalized) {
        return null;
    }

    const gh = parseGitHubRepoUrl(normalized);
    if (gh) {
        return await fetchGitHubProject(normalized, gh.owner, gh.repo);
    }

    return await fetchWebsiteProject(normalized);
}

async function fetchMultipleProjects(input) {
    const urls = parseProjectLinks(input);
    if (!urls.length) {
        return { urls: [], projectContexts: [] };
    }

    const settled = await Promise.allSettled(
        urls.map((url) => fetchProjectContext(url))
    );

    const projectContexts = settled
        .filter((r) => r.status === "fulfilled" && r.value)
        .map((r) => r.value);

    return { urls, projectContexts };
}

function formatProjectsForPrompt(projectContexts = []) {
    if (!projectContexts.length) {
        return "No project links were provided.";
    }

    return projectContexts
        .map((p, idx) => {
            const lines = [
                `Project ${idx + 1}: ${p.name || p.url}`,
                `- URL: ${p.url} (${p.type})`,
                p.description ? `- Description: ${p.description}` : "",
                p.techStack?.length ? `- Tech Stack / Languages: ${p.techStack.join(", ")}` : "",
                p.topics?.length ? `- Topics: ${p.topics.join(", ")}` : "",
                p.fileTree?.length ? `- Root Files/Folders: ${p.fileTree.join(", ")}` : "",
                p.stars ? `- GitHub Stars: ${p.stars}` : "",
                p.readmeSnippet ? `- Details / README Excerpt:\n${p.readmeSnippet.slice(0, 3500)}` : "",
                p.note ? `- Fetch Note: ${p.note}` : "",
            ].filter(Boolean);
            return lines.join("\n");
        })
        .join("\n\n---\n\n");
}

module.exports = {
    parseProjectLinks,
    parseGitHubRepoUrl,
    normalizeUrl,
    isBlockedHostname,
    fetchProjectContext,
    fetchMultipleProjects,
    formatProjectsForPrompt,
};
