// Curated bank of 10 important interview questions per core topic.
// Used as a reliable fallback when AI quota is exceeded or API key is missing,
// guaranteeing every topic ALWAYS has 10 practical, interview-ready Q&As.

const TOPIC_QUESTION_BANK = {
    "JavaScript": [
        {
            question: "Explain closures in JavaScript and give a real-world use case.",
            intention: "Tests understanding of lexical scoping and memory retention.",
            answer: "A closure is a function bundled with its lexical environment, allowing it to access outer-scope variables even after the outer function has finished executing. Common uses include data privacy (module pattern), function factories, debouncing, throttling, and memoization.",
            difficulty: "Medium",
        },
        {
            question: "How does the JavaScript event loop handle microtasks vs macrotasks?",
            intention: "Checks mastery of async execution order in JS.",
            answer: "After executing synchronous code on the call stack, the event loop drains the entire microtask queue (Promise callbacks, queueMicrotask, MutationObserver) before running the next macrotask (setTimeout, setInterval, I/O callbacks). That's why Promise.resolve().then(...) runs before setTimeout(..., 0).",
            difficulty: "Hard",
        },
        {
            question: "What is the difference between var, let, and const? Explain hoisting and TDZ.",
            intention: "Evaluates core JS scoping and declaration rules.",
            answer: "var is function-scoped, hoisted and initialized as undefined, and allows redeclaration. let and const are block-scoped, hoisted into the Temporal Dead Zone (TDZ) until their declaration line, and cannot be redeclared in the same scope. const prevents reassignment of the binding, though object/array contents remain mutable.",
            difficulty: "Easy",
        },
        {
            question: "How does the 'this' keyword get determined in JavaScript?",
            intention: "Checks understanding of binding rules and arrow functions.",
            answer: "For regular functions, 'this' depends on how the function is called: implicit binding (object method), explicit binding (call/apply/bind), constructor binding (new), or default binding (global/undefined in strict mode). Arrow functions do not have their own 'this'—they lexically inherit it from the enclosing scope.",
            difficulty: "Medium",
        },
        {
            question: "Explain debouncing vs throttling with examples.",
            intention: "Tests practical performance optimization for UI events.",
            answer: "Debouncing delays execution until after a quiet period with no new triggers (ideal for search autocomplete inputs). Throttling guarantees a function executes at most once per specified interval during continuous events (ideal for scroll, resize, or mousemove handlers).",
            difficulty: "Medium",
        },
        {
            question: "What are Promises, async/await, and how do Promise.all, Promise.allSettled, and Promise.race differ?",
            intention: "Assesses ability to coordinate concurrent async tasks.",
            answer: "Promises represent eventual completion or failure of an async operation; async/await is syntactic sugar on top of them. Promise.all rejects fast if any promise fails; Promise.allSettled waits for every promise and returns status objects; Promise.race settles with whichever promise finishes first.",
            difficulty: "Medium",
        },
        {
            question: "Explain prototypal inheritance in JavaScript.",
            intention: "Checks deep understanding of JS object model.",
            answer: "Every JS object has an internal [[Prototype]] link to another object. When accessing a property not found directly on the object, JS walks up the prototype chain until it finds the property or reaches null. ES6 classes are syntactic sugar over prototype-based inheritance.",
            difficulty: "Medium",
        },
        {
            question: "What is the difference between shallow copy and deep copy?",
            intention: "Prevents common state mutation bugs in apps.",
            answer: "A shallow copy (spread operator, Object.assign) duplicates only top-level properties, leaving nested objects shared by reference. A deep copy (structuredClone, recursive cloning) creates independent copies of all nested levels so mutating one does not affect the other.",
            difficulty: "Easy",
        },
        {
            question: "Explain event bubbling, capturing, and event delegation.",
            intention: "Tests DOM event handling and memory efficiency.",
            answer: "Events propagate down during the capturing phase to the target and then bubble back up to ancestors. Event delegation attaches a single listener to a parent element and checks event.target to handle events for many dynamic children, reducing memory usage and simplifying updates.",
            difficulty: "Medium",
        },
        {
            question: "What is the difference between == and ===, and how does type coercion work?",
            intention: "Evaluates bug-free comparison practices.",
            answer: "=== (strict equality) checks both value and type with no coercion. == (loose equality) converts operands to a common type before comparing, leading to surprises like '' == false or null == undefined. Prefer === in almost all cases.",
            difficulty: "Easy",
        },
    ],

    "React": [
        {
            question: "Explain how React reconciliation and the Virtual DOM work.",
            intention: "Checks core understanding of React rendering internals.",
            answer: "React keeps a lightweight in-memory tree (Virtual DOM / Fiber tree). When state or props change, React renders a new tree, diffs it against the previous one using heuristics (element type and list keys), and commits only the minimal DOM mutations needed.",
            difficulty: "Medium",
        },
        {
            question: "What is the difference between state and props in React?",
            intention: "Tests fundamental component data flow.",
            answer: "Props are read-only inputs passed from parent to child components to configure behavior and UI. State is mutable data owned and managed by a component that triggers re-renders when updated.",
            difficulty: "Easy",
        },
        {
            question: "How does useEffect work, and how do you avoid infinite loops and memory leaks?",
            intention: "Evaluates mastery of side effects and cleanup.",
            answer: "useEffect runs after commit for side effects like fetching data, timers, or subscriptions. Always include every reactive dependency accurately (use functional state updates or memoized callbacks to prevent loops), and return a cleanup function to cancel subscriptions, timers, or AbortControllers.",
            difficulty: "Medium",
        },
        {
            question: "When should you use useMemo and useCallback vs not using them?",
            intention: "Checks practical React performance optimization judgment.",
            answer: "useMemo caches expensive computed values; useCallback caches function references to prevent unnecessary re-renders of React.memo children or re-running effects. Don't overuse them—they add memory and comparison overhead, so apply them where profiling shows measurable benefit or referential stability is needed.",
            difficulty: "Medium",
        },
        {
            question: "Why are keys important in React lists, and why shouldn't you use array index as a key?",
            intention: "Tests understanding of identity tracking during re-renders.",
            answer: "Keys give each list item a stable identity across renders so React knows which items changed, moved, or were removed. Using array indices causes wrong component state reuse and UI bugs whenever items are inserted, deleted, or reordered.",
            difficulty: "Easy",
        },
        {
            question: "What is the difference between controlled and uncontrolled components?",
            intention: "Evaluates form management best practices.",
            answer: "Controlled components store form values in React state and update via onChange, giving full control for validation and formatting. Uncontrolled components let the DOM hold the value and read it via refs—useful for simple forms or file inputs.",
            difficulty: "Easy",
        },
        {
            question: "How do you manage global state (Context API vs Redux / Zustand)?",
            intention: "Assesses architectural judgment for app state.",
            answer: "Use local state first, lift state up when shared by siblings, and use Context API for low-frequency globals like theme or auth. For complex, frequently updated state with derived selectors or devtools needs, Redux Toolkit or Zustand avoids unnecessary Context re-renders.",
            difficulty: "Medium",
        },
        {
            question: "What are Custom Hooks in React and why are they useful?",
            intention: "Checks code reuse and clean architecture patterns.",
            answer: "Custom hooks are functions starting with 'use' that encapsulate stateful logic (like fetching, debouncing, auth, or form handling) using built-in hooks. They keep components clean and let multiple components reuse logic while keeping independent state.",
            difficulty: "Easy",
        },
        {
            question: "How do you handle Error Boundaries and loading/error states gracefully?",
            intention: "Evaluates production resilience in React apps.",
            answer: "Error Boundaries catch rendering errors in child trees to display fallback UI instead of crashing the whole app. Combine them with explicit loading/empty/error states for async requests (or Suspense + React Query) and log errors to a monitoring tool.",
            difficulty: "Medium",
        },
        {
            question: "How would you optimize a slow React application?",
            intention: "Tests real-world debugging and performance skills.",
            answer: "Start with React DevTools Profiler to find wasted or slow renders. Then apply targeted fixes: split large bundles with React.lazy, virtualize long lists (react-window), colocate state lower in the tree, memoize expensive rows/calculations, and debounce rapid input updates.",
            difficulty: "Hard",
        },
    ],

    "Node.js & Express": [
        {
            question: "Explain the Node.js architecture and why it scales well for I/O-bound workloads.",
            intention: "Tests foundational Node.js runtime knowledge.",
            answer: "Node.js runs JS on a single main thread using V8 and delegates non-blocking I/O (files, network, DNS) to libuv's event loop and worker thread pool. It handles thousands of concurrent connections efficiently with low memory overhead, though heavy CPU-bound tasks block the loop unless offloaded to Worker Threads.",
            difficulty: "Medium",
        },
        {
            question: "What is middleware in Express.js and how does the execution pipeline work?",
            intention: "Checks understanding of request/response lifecycle.",
            answer: "Middleware functions receive (req, res, next) and run sequentially in registration order. They can inspect or modify req/res, terminate the response, or call next() to continue. Error-handling middleware takes 4 arguments (err, req, res, next) and should be registered last.",
            difficulty: "Easy",
        },
        {
            question: "How do you design secure, RESTful APIs?",
            intention: "Evaluates backend engineering and API standards.",
            answer: "Use resource-oriented nouns, proper HTTP verbs (GET, POST, PUT/PATCH, DELETE), accurate status codes (200, 201, 400, 401, 403, 404, 409, 500), schema validation (Zod/Joi), pagination/filtering, consistent error formats, auth/RBAC middleware, and rate limiting.",
            difficulty: "Medium",
        },
        {
            question: "How does JWT authentication work, and how do you store tokens safely?",
            intention: "Tests practical auth security.",
            answer: "A server signs a header.payload.signature token after verifying credentials. Clients send it via HttpOnly, Secure, SameSite cookies (preferred to mitigate XSS) or Authorization headers. Use short-lived access tokens paired with rotated refresh tokens and token revocation/blacklists for logout.",
            difficulty: "Medium",
        },
        {
            question: "How do you handle errors cleanly in an Express app without crashing?",
            intention: "Assesses production stability and maintainability.",
            answer: "Wrap async handlers (Express 5 forwards rejected promises automatically), throw custom AppError classes with HTTP status codes, handle everything in centralized error middleware, avoid leaking stack traces in production, and attach graceful handlers for unhandledRejection and SIGTERM.",
            difficulty: "Medium",
        },
        {
            question: "What is the difference between authentication and authorization?",
            intention: "Verifies core security terminology and access control.",
            answer: "Authentication verifies who the user is (login, JWT, OAuth). Authorization verifies what that authenticated user is allowed to do (e.g., RBAC or checking resource ownership like report.user === req.user.id).",
            difficulty: "Easy",
        },
        {
            question: "What are Node.js Streams and when would you use them?",
            intention: "Checks memory-efficient backend engineering.",
            answer: "Streams process data piece by piece (Readable, Writable, Duplex, Transform) rather than loading an entire file or response into memory. They are ideal for large file uploads/downloads, video streaming, CSV processing, and proxying HTTP responses.",
            difficulty: "Hard",
        },
        {
            question: "How do you protect a Node.js API against common attacks (CORS, Rate Limiting, Injection)?",
            intention: "Tests security awareness for web backends.",
            answer: "Configure strict CORS origins, use Helmet security headers, validate and sanitize all inputs, use parameterized queries/ORM protections to stop SQL/NoSQL injection, apply rate limiting on auth/expensive endpoints, and keep secrets strictly in environment variables.",
            difficulty: "Medium",
        },
        {
            question: "How do you handle CPU-intensive tasks in Node.js?",
            intention: "Checks ability to prevent event loop blocking.",
            answer: "Offload heavy CPU work (image processing, PDF generation, encryption, ML) to Worker Threads, child processes, or an external job queue (BullMQ/Redis) so the main event loop stays responsive for incoming API requests.",
            difficulty: "Hard",
        },
        {
            question: "What is the difference between process.nextTick() and setImmediate()?",
            intention: "Tests nuanced event-loop knowledge.",
            answer: "process.nextTick() executes immediately after the current operation completes, before moving to the next event loop phase (and can starve I/O if called recursively). setImmediate() schedules the callback in the 'check' phase after I/O events have processed.",
            difficulty: "Hard",
        },
    ],

    "Databases (SQL & MongoDB)": [
        {
            question: "When would you choose a SQL database over MongoDB (NoSQL), and vice versa?",
            intention: "Tests data modeling and database selection judgment.",
            answer: "Choose SQL (PostgreSQL/MySQL) for strongly relational data, complex joins, strict schemas, and multi-row ACID financial transactions. Choose MongoDB when data is naturally hierarchical/document-shaped, schema evolves rapidly, or horizontal sharding and fast single-document reads matter most.",
            difficulty: "Easy",
        },
        {
            question: "What are database indexes, how do they work, and what are their trade-offs?",
            intention: "Checks query performance optimization skills.",
            answer: "Indexes (commonly B-Trees) allow the database to locate rows in O(log n) instead of scanning the entire table. They dramatically speed up reads, WHERE clauses, JOINs, and sorts, but add storage overhead and slow down writes (INSERT/UPDATE/DELETE) because indexes must also be updated.",
            difficulty: "Medium",
        },
        {
            question: "Explain ACID properties in databases.",
            intention: "Tests core transaction reliability concepts.",
            answer: "Atomicity ensures a transaction runs all-or-nothing. Consistency moves the DB from one valid state to another. Isolation prevents concurrent transactions from interfering incorrectly. Durability guarantees committed changes survive crashes or restarts.",
            difficulty: "Easy",
        },
        {
            question: "What is the difference between INNER JOIN, LEFT JOIN, RIGHT JOIN, and FULL OUTER JOIN?",
            intention: "Verifies essential SQL querying skills.",
            answer: "INNER JOIN returns only matching rows from both tables. LEFT JOIN returns all left-table rows with NULLs for unmatched right rows. RIGHT JOIN does the inverse. FULL OUTER JOIN returns all rows from both tables, filling unmatched sides with NULLs.",
            difficulty: "Easy",
        },
        {
            question: "In MongoDB, when should you embed documents vs reference them?",
            intention: "Assesses NoSQL schema design skill.",
            answer: "Embed when sub-data is tightly coupled, bounded in size, and almost always read with its parent (e.g., order items, user address). Reference when data is large, unbounded (e.g., comments, logs), frequently updated independently, or shared across multiple collections.",
            difficulty: "Medium",
        },
        {
            question: "What is the N+1 query problem and how do you solve it?",
            intention: "Evaluates real-world ORM and query efficiency.",
            answer: "N+1 happens when code fetches N parent rows in 1 query and then runs N separate queries in a loop for child data. Solve it using SQL JOINs, eager loading (include/populate), batch loading ($in / DataLoader), or MongoDB $lookup aggregations.",
            difficulty: "Medium",
        },
        {
            question: "Explain normalization vs denormalization.",
            intention: "Checks schema design trade-offs.",
            answer: "Normalization (1NF–3NF) eliminates duplicate data and update anomalies by splitting entities into related tables. Denormalization intentionally duplicates select data to minimize joins and speed up read-heavy workloads at the cost of extra write synchronization.",
            difficulty: "Medium",
        },
        {
            question: "What is a MongoDB Aggregation Pipeline? Give a practical example.",
            intention: "Tests advanced NoSQL querying capabilities.",
            answer: "An aggregation pipeline processes documents through sequential stages such as $match, $group, $lookup, $project, $sort, and $limit. For example, filtering completed orders with $match, grouping by month with $group to sum revenue, and sorting descending.",
            difficulty: "Medium",
        },
        {
            question: "How do you paginate large datasets efficiently (offset vs cursor pagination)?",
            intention: "Assesses scalability of database queries.",
            answer: "Offset pagination (SKIP/LIMIT) slows down at high page numbers because the DB scans and discards prior rows, and can shift items on inserts. Cursor/keyset pagination queries rows strictly after the last seen indexed value (e.g., createdAt < cursor), staying fast and consistent at scale.",
            difficulty: "Hard",
        },
        {
            question: "How do you diagnose and fix a slow database query?",
            intention: "Checks practical debugging methodology.",
            answer: "Use EXPLAIN / EXPLAIN ANALYZE to inspect the query plan for full collection/table scans, missing or unused indexes, bad join order, or large in-memory sorts. Fix by adding targeted compound indexes, selecting only needed fields, rewriting subqueries, or introducing caching.",
            difficulty: "Hard",
        },
    ],

    "Data Structures & Algorithms": [
        {
            question: "What is the difference between an Array and a Linked List in terms of time complexity?",
            intention: "Checks core data structure trade-offs.",
            answer: "Arrays offer O(1) random access by index and good cache locality, but O(n) insertion/deletion in the middle. Linked lists offer O(1) insertion/deletion when given a node pointer, but O(n) lookup by index and extra memory for pointers.",
            difficulty: "Easy",
        },
        {
            question: "How does a Hash Map work internally and how are collisions handled?",
            intention: "Tests understanding of the most-used interview DS.",
            answer: "A hash map computes a hash code for a key and maps it to a bucket index, enabling O(1) average lookup/insert/delete. Collisions are resolved via separate chaining (linked list or balanced tree per bucket) or open addressing (linear/quadratic probing), resizing when load factor exceeds a threshold.",
            difficulty: "Medium",
        },
        {
            question: "Explain the Two-Pointer and Sliding Window patterns with examples.",
            intention: "Evaluates algorithmic problem-solving patterns.",
            answer: "Two pointers use two indices moving toward or along an array/list (e.g., valid palindrome, 3Sum, remove duplicates). Sliding window maintains a contiguous subarray/substring range expanding and shrinking dynamically (e.g., longest substring without repeating characters).",
            difficulty: "Medium",
        },
        {
            question: "Compare BFS and DFS graph/tree traversals and when to use each.",
            intention: "Checks graph and tree traversal mastery.",
            answer: "BFS uses a queue and explores level by level, making it ideal for shortest paths in unweighted graphs. DFS uses recursion or a stack and goes deep first, ideal for cycle detection, topological sorting, path existence, and backtracking.",
            difficulty: "Medium",
        },
        {
            question: "When does Binary Search apply, and how do you avoid off-by-one bugs?",
            intention: "Tests precision on divide-and-conquer problems.",
            answer: "Binary search works whenever the search space is monotonic (sorted array or monotonic answer predicate). Use mid = low + Math.floor((high - low) / 2), define a clear loop invariant for [low, high], and shrink strictly past mid to prevent infinite loops.",
            difficulty: "Easy",
        },
        {
            question: "What is Dynamic Programming? Explain memoization vs tabulation.",
            intention: "Evaluates optimization for overlapping subproblems.",
            answer: "DP solves problems exhibiting optimal substructure and overlapping subproblems by caching sub-results. Memoization is top-down recursion with a cache (computes only needed states). Tabulation is bottom-up iteration filling a table (no recursion stack overhead, easier space optimization).",
            difficulty: "Hard",
        },
        {
            question: "What is a Heap (Priority Queue) and give 2 real-world interview uses?",
            intention: "Checks priority-based problem solving.",
            answer: "A binary heap maintains min or max at the root with O(log n) insert/extract and O(1) peek. Common uses include finding the Kth largest/smallest element, merging K sorted lists, Dijkstra's shortest path, and task scheduling.",
            difficulty: "Medium",
        },
        {
            question: "Compare Merge Sort and Quick Sort (time, space, stability).",
            intention: "Tests sorting algorithm fundamentals.",
            answer: "Merge Sort guarantees O(n log n) in all cases and is stable, but requires O(n) extra space. Quick Sort averages O(n log n) with O(log n) stack space and great cache performance, though its worst case is O(n^2) with bad pivots and it is not stable.",
            difficulty: "Medium",
        },
        {
            question: "How do you detect a cycle in a Linked List in O(1) extra space?",
            intention: "Tests Floyd's Tortoise and Hare algorithm.",
            answer: "Use a slow pointer moving 1 step and a fast pointer moving 2 steps. If there is a cycle, they are guaranteed to meet inside it. If fast reaches null, the list has no cycle. To find the cycle entry, reset one pointer to head and advance both by 1 step.",
            difficulty: "Easy",
        },
        {
            question: "What is Big-O notation? Explain O(1), O(log n), O(n), O(n log n), and O(n^2).",
            intention: "Verifies core complexity analysis skills.",
            answer: "Big-O describes the upper-bound growth rate of time or space as input size n grows, ignoring constants. Examples: array index lookup O(1), binary search O(log n), linear scan O(n), merge sort O(n log n), nested loops over all pairs O(n^2).",
            difficulty: "Easy",
        },
    ],

    "System Design": [
        {
            question: "How would you design a URL shortener like Bitly?",
            intention: "Classic end-to-end system design evaluation.",
            answer: "Cover requirements (read-heavy), short code generation (base62 encoding of distributed ID/counter), DB schema mapping shortCode -> longUrl, Redis cache for hot redirects, 301 vs 302 redirect trade-offs, analytics async queue, and rate limiting.",
            difficulty: "Medium",
        },
        {
            question: "Explain horizontal scaling vs vertical scaling and when to use each.",
            intention: "Checks foundational scalability understanding.",
            answer: "Vertical scaling upgrades CPU/RAM on a single machine—simple but hits hardware limits and creates a single point of failure. Horizontal scaling adds more instances behind a load balancer—great for stateless services, high availability, and elastic traffic growth.",
            difficulty: "Easy",
        },
        {
            question: "How does caching work (Redis/CDN) and what cache invalidation strategies exist?",
            intention: "Evaluates latency reduction and consistency trade-offs.",
            answer: "CDNs cache static/edge assets close to users; Redis caches hot DB queries/sessions in memory. Common strategies include cache-aside (lazy loading), write-through, and write-back. Mitigate stale data with TTLs, event-driven invalidation, and versioned keys.",
            difficulty: "Medium",
        },
        {
            question: "What is a Load Balancer and which routing algorithms are commonly used?",
            intention: "Tests distributed traffic management basics.",
            answer: "A load balancer distributes incoming requests across healthy backend servers for availability and throughput. Algorithms include Round Robin, Weighted Round Robin, Least Connections, and IP Hash (for sticky routing). Layer 4 routes TCP/UDP; Layer 7 routes HTTP with path/header rules.",
            difficulty: "Easy",
        },
        {
            question: "How would you design a rate limiter?",
            intention: "Checks API protection and distributed state design.",
            answer: "Choose an algorithm (Token Bucket, Leaky Bucket, Fixed/Sliding Window Log or Counter). Store counters in Redis using atomic Lua scripts or INCR + EXPIRE for consistency across multiple servers. Return HTTP 429 with Retry-After headers when limits are exceeded.",
            difficulty: "Hard",
        },
        {
            question: "When should you use a Message Queue (RabbitMQ / Kafka / SQS)?",
            intention: "Assesses asynchronous decoupling patterns.",
            answer: "Use message queues to decouple producers and consumers for slow or bursty tasks (emails, notifications, AI jobs, video transcoding), smooth traffic spikes, retry failed jobs safely, and avoid blocking user-facing API responses.",
            difficulty: "Medium",
        },
        {
            question: "Explain the CAP theorem with practical examples.",
            intention: "Tests distributed database trade-off thinking.",
            answer: "During a network partition (P), a distributed system must choose between Consistency (every read sees the latest write) and Availability (every request receives a non-error response). CP prioritizes accuracy (e.g., banking/consensus); AP prioritizes uptime (e.g., feeds/carts).",
            difficulty: "Medium",
        },
        {
            question: "How do microservices compare with a modular monolith?",
            intention: "Evaluates pragmatic architectural judgment.",
            answer: "A modular monolith is faster to build, easier to debug, and simpler to transact in—best for small/early-stage teams. Microservices allow independent scaling, deployment, and tech stacks for large teams, but introduce network latency, distributed tracing, and eventual consistency complexity.",
            difficulty: "Medium",
        },
        {
            question: "How do you ensure high availability and zero-downtime deployments?",
            intention: "Checks production reliability mindset.",
            answer: "Eliminate single points of failure with multi-AZ replication, health checks, auto-scaling, graceful shutdowns, and circuit breakers. Deploy using rolling updates, blue-green, or canary releases with backward-compatible DB migrations (expand-and-contract pattern).",
            difficulty: "Hard",
        },
        {
            question: "Explain idempotency and why it matters in distributed APIs.",
            intention: "Tests correctness under retries and network failures.",
            answer: "An idempotent operation produces the same final state whether executed once or multiple times. Clients retrying timed-out payment or order POST requests should send an Idempotency-Key header so the server deduplicates requests and prevents double-charging.",
            difficulty: "Medium",
        },
    ],

    "HTML, CSS & Web Fundamentals": [
        {
            question: "What happens step by step when you type a URL into a browser and press Enter?",
            intention: "Tests end-to-end web fundamentals.",
            answer: "DNS resolves the domain to an IP, TCP handshake (plus TLS handshake for HTTPS) connects to the server, browser sends HTTP request, server responds with HTML, browser parses HTML/CSS into DOM/CSSOM, builds the render tree, runs layout/paint, and executes JS.",
            difficulty: "Medium",
        },
        {
            question: "Explain the CSS Box Model and box-sizing: border-box.",
            intention: "Verifies core layout fundamentals.",
            answer: "Every element has content, padding, border, and margin. Under default content-box, padding and border add on top of declared width/height. With border-box, width and height include padding and border, making responsive layouts predictable.",
            difficulty: "Easy",
        },
        {
            question: "When should you use Flexbox vs CSS Grid?",
            intention: "Checks practical modern CSS layout skills.",
            answer: "Flexbox is 1-dimensional (row OR column)—ideal for navbars, toolbars, centering, and item alignment. CSS Grid is 2-dimensional (rows AND columns)—ideal for page layouts, dashboards, and responsive card grids.",
            difficulty: "Easy",
        },
        {
            question: "What is CORS and why do browsers enforce it?",
            intention: "Tests understanding of a super common web issue.",
            answer: "CORS (Cross-Origin Resource Sharing) is a browser security mechanism built on the Same-Origin Policy. Servers explicitly opt in to cross-origin requests via headers like Access-Control-Allow-Origin. Non-simple requests trigger an OPTIONS preflight check first.",
            difficulty: "Easy",
        },
        {
            question: "Compare localStorage, sessionStorage, and Cookies.",
            intention: "Checks client-side storage and security awareness.",
            answer: "Cookies (~4KB) are sent automatically with HTTP requests and support HttpOnly/Secure/SameSite flags for auth tokens. localStorage (~5–10MB) persists across browser restarts and is JS-accessible (vulnerable to XSS). sessionStorage lasts only for the current browser tab.",
            difficulty: "Easy",
        },
        {
            question: "Explain semantic HTML and web accessibility (a11y) best practices.",
            intention: "Evaluates inclusive, maintainable frontend engineering.",
            answer: "Use semantic tags (header, nav, main, button, section, article) for meaning and screen reader navigation. Support keyboard focus states, label all form inputs, add meaningful alt text, ensure good color contrast, and use ARIA attributes only when native HTML falls short.",
            difficulty: "Easy",
        },
        {
            question: "What are Core Web Vitals (LCP, INP, CLS) and how do you improve them?",
            intention: "Tests frontend performance awareness.",
            answer: "LCP measures main content load speed (optimize images, CDN, preload fonts). INP measures responsiveness to user interactions (reduce main-thread JS blocking). CLS measures visual stability (reserve explicit width/height for images and dynamic slots).",
            difficulty: "Medium",
        },
        {
            question: "Explain CSS specificity and how conflicts are resolved.",
            intention: "Checks debugging of styling overrides.",
            answer: "Specificity follows: inline styles > ID selectors > classes/attributes/pseudo-classes > element selectors/pseudo-elements. Later rules win on ties, and !important overrides normal cascade (use sparingly to keep CSS maintainable).",
            difficulty: "Easy",
        },
        {
            question: "Explain the difference between script, script async, and script defer.",
            intention: "Checks page load optimization knowledge.",
            answer: "Normal <script> pauses HTML parsing to download and execute. async downloads in parallel and executes immediately once ready (order not guaranteed). defer downloads in parallel and executes in document order after HTML parsing completes.",
            difficulty: "Medium",
        },
        {
            question: "How does HTTPS protect data compared to HTTP?",
            intention: "Tests basic transport security knowledge.",
            answer: "HTTPS wraps HTTP in TLS encryption. It provides confidentiality (encrypted traffic), integrity (prevents tampering), and authenticity (server certificates verified by a Certificate Authority).",
            difficulty: "Easy",
        },
    ],

    "Git, DevOps & Security": [
        {
            question: "What is the difference between git merge and git rebase?",
            intention: "Checks practical version control judgment.",
            answer: "git merge preserves exact branch history by creating a merge commit (safe on shared branches). git rebase replays your commits on top of another branch for a clean linear history—great for local feature branches, never rewrite shared main history.",
            difficulty: "Easy",
        },
        {
            question: "How do you resolve a Git merge conflict safely?",
            intention: "Evaluates real collaboration workflows.",
            answer: "Pull/inspect the conflicting markers, understand the intent behind both changes (talk to the author if unclear), edit to the correct combined behavior, run tests, stage the resolved files, and complete the merge/rebase.",
            difficulty: "Easy",
        },
        {
            question: "What is Docker and how do containers differ from virtual machines?",
            intention: "Tests modern deployment fundamentals.",
            answer: "Containers package an app and its dependencies and share the host OS kernel, making them lightweight and fast to start. VMs virtualize full hardware and run a separate guest OS per VM—stronger isolation but much heavier.",
            difficulty: "Medium",
        },
        {
            question: "Explain CI/CD and what steps belong in a standard pipeline.",
            intention: "Assesses software delivery discipline.",
            answer: "Continuous Integration automatically runs linting, type-checks, unit/integration tests, and security scans on every PR. Continuous Delivery/Deployment builds immutable artifacts (e.g. Docker images) and deploys safely to staging and production with rollback capability.",
            difficulty: "Easy",
        },
        {
            question: "What are the most common OWASP web vulnerabilities (XSS, CSRF, SQLi, SSRF) and fixes?",
            intention: "Checks security-first engineering practices.",
            answer: "XSS: escape output and use CSP. CSRF: SameSite cookies and CSRF tokens. SQL/NoSQL injection: parameterized queries and input validation. SSRF: validate URLs and block private/internal IP ranges before server-side fetches.",
            difficulty: "Medium",
        },
        {
            question: "How should secrets and environment variables be managed securely?",
            intention: "Prevents credential leaks in repos and builds.",
            answer: "Never commit .env files or API keys to Git. Use .env.example for templates, store secrets in platform secret managers (Vercel/AWS Secrets Manager/GitHub Actions Secrets), rotate compromised keys immediately, and separate dev/staging/prod credentials.",
            difficulty: "Easy",
        },
        {
            question: "Explain the testing pyramid (Unit, Integration, E2E tests).",
            intention: "Checks balanced QA strategy.",
            answer: "Have many fast, isolated unit tests at the base for pure logic; a solid layer of integration tests in the middle for APIs/DB/component interactions; and a focused set of slower E2E tests at the top for critical user journeys like signup and checkout.",
            difficulty: "Medium",
        },
        {
            question: "How do you debug a production issue that doesn't happen locally?",
            intention: "Tests systematic troubleshooting under pressure.",
            answer: "Check logs, error trackers (Sentry), metrics, and recent deployments/config diffs. Reproduce using production-like inputs or env vars in staging, isolate whether the fault is frontend, API, DB, or external service, apply a minimal safe fix or rollback, and add a regression test.",
            difficulty: "Medium",
        },
        {
            question: "What is the difference between git reset (--soft/--mixed/--hard) and git revert?",
            intention: "Checks safe history recovery skills.",
            answer: "git revert creates a new inverse commit—safe for undoing pushed commits on shared branches. git reset moves the branch pointer backward: --soft keeps staged changes, --mixed unstages them, and --hard discards working tree changes too.",
            difficulty: "Medium",
        },
        {
            question: "What are monitoring, logging, and alerting (the 3 pillars of observability)?",
            intention: "Evaluates operational readiness.",
            answer: "Structured logs record discrete events for debugging; metrics (latency, error rate, CPU, throughput) track system health trends and trigger alerts; distributed traces follow a request across services to pinpoint bottlenecks.",
            difficulty: "Medium",
        },
    ],

    "Python": [
        {
            question: "What is the difference between a list, tuple, set, and dict in Python?",
            intention: "Checks core Python data structure fluency.",
            answer: "Lists are ordered and mutable. Tuples are ordered and immutable (hashable if elements are). Sets are unordered collections of unique elements with O(1) average lookup. Dicts map unique hashable keys to values with insertion order preserved.",
            difficulty: "Easy",
        },
        {
            question: "Explain mutable vs immutable objects and the mutable default argument trap.",
            intention: "Catches classic Python bugs.",
            answer: "Strings, ints, floats, and tuples are immutable; lists, dicts, and sets are mutable. Default arguments are evaluated once at function definition time, so `def f(x=[])` shares the same list across calls—always default to `None` and initialize inside the function.",
            difficulty: "Medium",
        },
        {
            question: "What are decorators in Python and where are they used?",
            intention: "Tests higher-order function fluency.",
            answer: "A decorator is a callable that wraps another function or class to extend behavior without modifying its source code (using `@decorator`). Common uses include logging, authentication checks, caching (`@lru_cache`), retries, and route registration.",
            difficulty: "Medium",
        },
        {
            question: "What are generators and the `yield` keyword?",
            intention: "Checks memory-efficient iteration skills.",
            answer: "Generators lazily produce one item at a time using `yield`, keeping execution state paused between calls. Unlike building a full list in memory, generators handle massive files or infinite streams with minimal RAM.",
            difficulty: "Medium",
        },
        {
            question: "Explain the GIL (Global Interpreter Lock) in CPython.",
            intention: "Evaluates concurrency understanding in Python.",
            answer: "The GIL allows only one native thread to execute Python bytecode at a time inside a CPython process. Threading still helps I/O-bound tasks (since I/O releases the GIL), while CPU-bound parallelism should use `multiprocessing` or C extensions.",
            difficulty: "Hard",
        },
        {
            question: "What is the difference between `is` and `==` in Python?",
            intention: "Tests value vs identity comparison.",
            answer: "`==` checks value equality (via `__eq__`), whereas `is` checks object identity (same memory address). Use `is` for singletons like `None`, and `==` for comparing values.",
            difficulty: "Easy",
        },
        {
            question: "How do `*args` and `**kwargs` work?",
            intention: "Checks flexible API/function design.",
            answer: "`*args` collects extra positional arguments into a tuple, and `**kwargs` collects extra keyword arguments into a dictionary. They enable wrapper functions, decorators, and extensible APIs.",
            difficulty: "Easy",
        },
        {
            question: "What are context managers (`with` statement)?",
            intention: "Assesses safe resource management.",
            answer: "Context managers implement `__enter__` and `__exit__` (or use `@contextmanager`) to guarantee setup and cleanup—such as closing files, DB connections, or locks—even if an exception occurs.",
            difficulty: "Easy",
        },
        {
            question: "How does list comprehension differ from generator expressions?",
            intention: "Tests Pythonic idioms and memory awareness.",
            answer: "List comprehensions `[x*2 for x in data]` eagerly build and store a full list. Generator expressions `(x*2 for x in data)` lazily yield elements on demand, saving memory when iterating once.",
            difficulty: "Easy",
        },
        {
            question: "How does Python manage memory and garbage collection?",
            intention: "Checks runtime internals knowledge.",
            answer: "CPython primarily uses reference counting—objects are freed immediately when their reference count hits zero. A cyclic garbage collector runs periodically to detect and reclaim reference cycles that counting alone cannot free.",
            difficulty: "Hard",
        },
    ],

    "Java & Spring Boot": [
        {
            question: "Explain the 4 pillars of OOP with practical Java examples.",
            intention: "Checks foundational object-oriented design.",
            answer: "Encapsulation (private fields + controlled getters/setters), Abstraction (interfaces/abstract classes hiding details), Inheritance (reusing/extending parent classes), and Polymorphism (method overriding at runtime and overloading at compile time).",
            difficulty: "Easy",
        },
        {
            question: "What is the difference between HashMap and ConcurrentHashMap?",
            intention: "Tests thread safety and collections internals.",
            answer: "HashMap is not thread-safe and allows one null key. ConcurrentHashMap is thread-safe using fine-grained locking/CAS operations for high concurrency, does not allow null keys/values, and avoids locking the entire map on reads.",
            difficulty: "Medium",
        },
        {
            question: "Explain equals() and hashCode() contract in Java.",
            intention: "Prevents serious HashMap/HashSet bugs.",
            answer: "If two objects are equal via equals(), they MUST return the same hashCode(). Equal hash codes do not require equals() to be true (collisions). Violating this breaks lookups in hash-based collections.",
            difficulty: "Medium",
        },
        {
            question: "What is Dependency Injection (IoC) in Spring Boot?",
            intention: "Evaluates core Spring framework understanding.",
            answer: "Inversion of Control delegates object creation and wiring to the Spring Container. Dependency Injection (prefer constructor injection) supplies dependencies automatically, making classes loosely coupled, cleaner, and easier to unit test.",
            difficulty: "Easy",
        },
        {
            question: "Explain the difference between @Component, @Service, @Repository, and @RestController.",
            intention: "Checks idiomatic Spring layered architecture.",
            answer: "All are stereotypes discovered by component scanning. @Service marks business logic, @Repository marks data access (and translates DB exceptions), and @RestController combines @Controller + @ResponseBody for JSON REST endpoints.",
            difficulty: "Easy",
        },
        {
            question: "How does garbage collection work in the JVM?",
            intention: "Tests runtime performance understanding.",
            answer: "The JVM uses generational GC (Young Gen: Eden/Survivor, and Old Gen). Short-lived objects are collected cheaply in minor GCs; surviving objects promote to Old Gen. Modern collectors like G1GC and ZGC keep pause times low.",
            difficulty: "Hard",
        },
        {
            question: "What is the difference between checked and unchecked exceptions in Java?",
            intention: "Evaluates clean error handling.",
            answer: "Checked exceptions (e.g., IOException) are verified at compile time and must be caught or declared with throws. Unchecked exceptions (RuntimeException subclasses like NullPointerException) represent programming errors and aren't forced at compile time.",
            difficulty: "Easy",
        },
        {
            question: "Explain Java Streams API and lazy evaluation.",
            intention: "Checks modern Java fluency.",
            answer: "Streams process collections declaratively using intermediate ops (filter, map, sorted) that are lazy and only execute when a terminal op (collect, count, findFirst) runs.",
            difficulty: "Medium",
        },
        {
            question: "How does Spring Boot auto-configuration work?",
            intention: "Tests understanding of Spring Boot magic.",
            answer: "@SpringBootApplication enables auto-configuration, which inspects jars on the classpath and conditional annotations (@ConditionalOnClass, @ConditionalOnMissingBean) to register sensible default beans that you can override with your own configuration.",
            difficulty: "Medium",
        },
        {
            question: "How does @Transactional work in Spring and what are its pitfalls?",
            intention: "Catches real-world transaction bugs.",
            answer: "Spring wraps beans in proxies to open/commit/rollback DB transactions around annotated methods. Pitfalls: self-invocation within the same class bypasses the proxy, and by default it only rolls back on unchecked RuntimeExceptions unless rollbackFor is set.",
            difficulty: "Hard",
        },
    ],

    "Behavioral & HR": [
        {
            question: "Tell me about yourself and your background relevant to this role.",
            intention: "Assesses communication clarity and role alignment.",
            answer: "Keep it to 60–90 seconds: current role/education, core technical strengths, 1–2 standout projects with measurable impact, and why this specific role is the natural next step.",
            difficulty: "Easy",
        },
        {
            question: "Describe the most challenging technical problem you solved.",
            intention: "Evaluates depth of ownership and problem-solving.",
            answer: "Use STAR: explain the context/bottleneck, the root cause you discovered, the solution and trade-offs you evaluated, and the concrete measurable outcome (latency drop, fewer bugs, faster build).",
            difficulty: "Medium",
        },
        {
            question: "Tell me about a time requirements changed midway through a project.",
            intention: "Tests adaptability and stakeholder communication.",
            answer: "Explain how you stayed calm, evaluated impact on scope and deadlines, communicated trade-offs clearly to stakeholders, re-prioritized deliverables, and protected code quality.",
            difficulty: "Medium",
        },
        {
            question: "Describe a disagreement with a teammate or mentor and how you resolved it.",
            intention: "Evaluates maturity, empathy, and collaboration.",
            answer: "Focus on listening to their perspective, grounding the discussion in data/user impact/trade-offs rather than ego, finding consensus or running a small experiment, and moving forward together.",
            difficulty: "Medium",
        },
        {
            question: "Tell me about a mistake you made in production or a project. What did you learn?",
            intention: "Assesses accountability and growth mindset.",
            answer: "Own the mistake directly without blaming others, describe how quickly you fixed/mitigated it, and highlight the guardrail you added afterward (automated tests, checklist, monitoring) so it never happens again.",
            difficulty: "Medium",
        },
        {
            question: "How do you prioritize when you have multiple urgent deadlines?",
            intention: "Checks planning and reliability under pressure.",
            answer: "Clarify business impact and dependencies, break tasks into deliverable milestones, flag risks early to stakeholders, tackle high-impact blockers first, and avoid silently slipping deadlines.",
            difficulty: "Easy",
        },
        {
            question: "Tell me about a time you received critical feedback.",
            intention: "Evaluates coachability and professionalism.",
            answer: "Share specific constructive feedback you received, how you reflected on it objectively without defensiveness, the concrete habits you changed, and the measurable improvement afterward.",
            difficulty: "Easy",
        },
        {
            question: "What project are you most proud of and why?",
            intention: "Reveals engineering passion and real ownership.",
            answer: "Pick a project you built end-to-end or significantly shaped. Clearly explain the problem it solved, the tech stack and architecture choices, your personal contribution, and what you'd improve in v2.",
            difficulty: "Easy",
        },
        {
            question: "Why do you want to join our company and this role?",
            intention: "Assesses genuine motivation and research.",
            answer: "Connect the company's product/engineering challenges to your skills and career goals. Highlight what you can contribute immediately and what excites you about growing with the team.",
            difficulty: "Easy",
        },
        {
            question: "Where do you see yourself in 2–3 years?",
            intention: "Checks career direction and alignment.",
            answer: "Show ambition balanced with humility: becoming deeply strong in the core stack, taking end-to-end ownership of impactful features/systems, mentoring juniors, and growing with the company's engineering goals.",
            difficulty: "Easy",
        },
    ],
};

function findBankTopic(topicName) {
    const query = String(topicName || "").toLowerCase().trim();
    if (!query) return null;

    // Exact match first
    for (const key of Object.keys(TOPIC_QUESTION_BANK)) {
        if (key.toLowerCase() === query) {
            return { topic: key, questions: TOPIC_QUESTION_BANK[key] };
        }
    }

    // Fuzzy alias mapping
    const aliases = [
        { key: "JavaScript", match: ["javascript", "js", "es6", "typescript", "ts"] },
        { key: "React", match: ["react", "next", "frontend", "front-end", "redux", "ui"] },
        { key: "Node.js & Express", match: ["node", "express", "backend", "back-end", "rest", "api"] },
        { key: "Databases (SQL & MongoDB)", match: ["database", "sql", "mongo", "postgres", "mysql", "dbms", "nosql"] },
        { key: "Data Structures & Algorithms", match: ["dsa", "data structure", "algorithm", "coding", "leetcode"] },
        { key: "System Design", match: ["system design", "architecture", "scalability", "microservices", "distributed"] },
        { key: "HTML, CSS & Web Fundamentals", match: ["html", "css", "web", "browser", "tailwind", "http"] },
        { key: "Git, DevOps & Security", match: ["git", "devops", "docker", "security", "ci/cd", "testing", "cloud", "aws"] },
        { key: "Python", match: ["python", "django", "flask", "fastapi"] },
        { key: "Java & Spring Boot", match: ["java", "spring", "oop", "jvm"] },
        { key: "Behavioral & HR", match: ["behavioral", "behavioural", "hr", "soft skill", "leadership"] },
    ];

    for (const entry of aliases) {
        if (entry.match.some((m) => query.includes(m))) {
            return { topic: entry.key, questions: TOPIC_QUESTION_BANK[entry.key] };
        }
    }

    return null;
}

function getFallbackTopicQuestions(topicName) {
    const matched = findBankTopic(topicName);
    if (matched) {
        return matched.questions.map((q) => ({
            ...q,
            topic: topicName,
        }));
    }

    // Smart 10-question template for arbitrary custom topics
    const t = String(topicName || "Core Software Engineering").trim();
    return [
        {
            question: `What are the core fundamentals of ${t}, and what problem does it solve?`,
            intention: `Checks foundational understanding of ${t}.`,
            answer: `Define ${t} clearly, explain the core problems it addresses compared to older approaches, and mention one real-world project where you applied it.`,
            difficulty: "Easy",
            topic: t,
        },
        {
            question: `How does ${t} work internally under the hood?`,
            intention: `Evaluates depth beyond surface-level usage of ${t}.`,
            answer: `Walk through the key architecture, lifecycle, execution flow, or data model behind ${t}, highlighting what happens from input/request to final output.`,
            difficulty: "Medium",
            topic: t,
        },
        {
            question: `What are the most common mistakes developers make when working with ${t}?`,
            intention: `Tests hands-on experience and debugging awareness.`,
            answer: `Highlight 2–3 real pitfalls (misconfiguration, performance bottlenecks, poor error handling, security gaps) and explain how you prevent them in code.`,
            difficulty: "Medium",
            topic: t,
        },
        {
            question: `How do you optimize performance and scalability when using ${t}?`,
            intention: `Checks production-level engineering judgment.`,
            answer: `Discuss profiling/measuring bottlenecks first, applying caching, batching, indexing, lazy loading, or horizontal scaling where relevant, and validating the gain with metrics.`,
            difficulty: "Hard",
            topic: t,
        },
        {
            question: `What are the main alternatives to ${t}, and when would you choose one over another?`,
            intention: `Assesses ability to evaluate technology trade-offs.`,
            answer: `Compare ${t} against 1–2 common alternatives on complexity, ecosystem, performance, learning curve, and team constraints.`,
            difficulty: "Medium",
            topic: t,
        },
        {
            question: `How do you handle errors, edge cases, and failure recovery in ${t}?`,
            intention: `Tests reliability and defensive programming mindset.`,
            answer: `Explain input validation, graceful fallbacks, retries with backoff (when safe), clear error messages, and structured logging so issues are easy to diagnose.`,
            difficulty: "Medium",
            topic: t,
        },
        {
            question: `What security best practices should you follow with ${t}?`,
            intention: `Checks security awareness.`,
            answer: `Address authentication/authorization, input sanitization, secret management, least-privilege access, dependency updates, and safe defaults.`,
            difficulty: "Medium",
            topic: t,
        },
        {
            question: `How do you write clean, testable code with ${t}?`,
            intention: `Evaluates maintainability and QA habits.`,
            answer: `Separate business logic from infrastructure, mock external boundaries appropriately, write unit and integration tests for critical paths, and document non-obvious decisions.`,
            difficulty: "Easy",
            topic: t,
        },
        {
            question: `How would you debug a hard production issue related to ${t}?`,
            intention: `Checks structured troubleshooting methodology.`,
            answer: `Inspect logs/metrics/traces, reproduce with minimal inputs in staging, isolate variables step by step, apply the smallest safe fix, monitor post-deploy, and add a regression test.`,
            difficulty: "Hard",
            topic: t,
        },
        {
            question: `Describe a real feature or project where you used ${t}. What would you improve in version 2?`,
            intention: `Connects theoretical knowledge to real ownership.`,
            answer: `Summarize the goal, your architecture decisions, measurable impact, one challenge you overcame, and a concrete v2 improvement showing reflective learning.`,
            difficulty: "Medium",
            topic: t,
        },
    ];
}

module.exports = {
    TOPIC_QUESTION_BANK,
    findBankTopic,
    getFallbackTopicQuestions,
};
