/**
 * Single source of truth: the page and the terminal both read from this file.
 * The résumé does not: it is Aarush's own PDF, kept in public/ as it is. When it is replaced, change the date in RESUME_URL.
 */

export interface Engine {
  id: 'caliper' | 'crucible' | 'canopy';
  name: string;
  verb: string;
  status: string;
  body: string;
  /** One line for the home page. */
  short: string;
  facts: [label: string, text: string][];
  command: string;
  /** What the drawing beside it shows. */
  caption: string;
}

export interface CaliperCheck {
  id: string;
  title: string;
  text: string;
  command: string;
}

export interface ExperienceEntry {
  id: string;
  org: string;
  /** Employment type as LinkedIn shows it. */
  kind?: string;
  role: string;
  period: string;
  current?: boolean;
  location: string;
  summary: string;
  highlights: string[];
  stack: string[];
  url?: string;
}

export interface ProjectMode {
  id: string;
  label: string;
  summary: string;
  telemetry: string;
  code: string[];
}

export interface ProjectEntry {
  id: string;
  title: string;
  domain: string;
  tagline: string;
  shortSummary: string;
  architecture: string;
  highlights: string[];
  stack: string[];
  metric: { value: string; label: string };
  repoUrl: string;
  liveUrl?: string;
  liveLabel?: string;
  modes: ProjectMode[];
}

/** The date is there so that nobody is handed yesterday's copy from a cache. */
export const RESUME_URL = '/Aarush-Sharma-Resume.pdf?v=2026-12-30';

export const IDENTITY = {
  name: 'Aarush Sharma',
  handle: '4aru5h',
  role: 'Founder of Carapace',
  discipline: 'Security & systems engineer',
  location: 'Mumbai, India',
  email: 'audit@carapacesystems.com',
  github: 'https://github.com/4aru5h',
  linkedin: 'https://www.linkedin.com/in/4aru5h',
  liveSite: 'https://4aru5h.in',
  lead: 'I build automated web, email and network security for businesses, in Rust.',
} as const;

export const CARAPACE = {
  name: 'Carapace',
  url: 'https://www.carapacesystems.com',
  host: 'carapacesystems.com',
  caliperRepo: 'https://github.com/4aru5h/caliper-lite',
  lead: 'Carapace checks what bots and scammers can reach on a business’s website, email and office network, fixes it, and proves the fix held.',
  detail: 'I founded it. Its three engines are built from scratch in Rust: one to measure, one to fix, one to guard.',
} as const;

/** Canopy is in testing. Never describe it as for sale or as running on customer sites. */
export const ENGINES: Engine[] = [
  {
    id: 'caliper',
    name: 'Caliper',
    verb: 'Measure',
    status: 'Source-available',
    body: 'A security auditing engine that runs as a command line tool and a native desktop app. It reads what a website, email domain or office network already exposes, scores each finding with CVSS v3.1, and explains it in plain language.',
    short: 'Reads what a website, email domain or office network already exposes, and scores each finding with CVSS v3.1.',
    facts: [
      ['Reports', 'PDF, HTML and SARIF. Plain language for the owner, CVSS vectors and full evidence for the developer.'],
      ['Limits', 'It never submits forms, guesses passwords or sends attack payloads.'],
      ['Permission', 'Every scan asks who authorized it and records the name in the report.'],
    ],
    command: '$ caliper audit example.com',
    caption: 'As the scan passes, the shell turns to wireframe and its weak plates show in blue.',
  },
  {
    id: 'crucible',
    name: 'Crucible',
    verb: 'Fix',
    status: 'In-house',
    body: 'Carapace’s automated remediation engine. The client approves one sealed plan, and Crucible makes only the changes that plan lists.',
    short: 'The client approves one sealed plan. Crucible makes only the changes on it, then Caliper checks every one.',
    facts: [
      ['Before', 'Current settings are saved to disk before the first change.'],
      ['After', 'Caliper visits every finding again. One counts as fixed only when the site’s own answer proves it.'],
      ['Out of reach', 'Anything Crucible can’t change arrives as clear written steps.'],
    ],
    command: '$ crucible apply plan.json --approved-by "Client"',
    caption: 'The weak plates are reseated one at a time until the shell is whole.',
  },
  {
    id: 'canopy',
    name: 'Canopy',
    verb: 'Guard',
    status: 'In testing, not for sale',
    body: 'A defensive guard being built to keep watch once the gaps are closed. It is designed to add up small, patient probes over weeks and slow suspicious visitors down.',
    short: 'Being built to add up small, patient probes over weeks and slow suspicious visitors down.',
    facts: [
      ['Status', 'Still in testing. It is not for sale and does not run on customer sites.'],
      ['Built as', 'Rust compiled to WebAssembly, for a Cloudflare Worker in front of the site.'],
      ['If it breaks', 'It is built to fail open, so visitors still reach the site.'],
    ],
    command: '$ canopy status lab',
    caption: 'What Canopy is being built to do: probes slow at the edge and turn away.',
  },
];

/** Commands and behaviour as documented in Caliper's README. */
export const CALIPER_CHECKS: CaliperCheck[] = [
  {
    id: 'web',
    title: 'Websites',
    text: 'Crawls the site and checks TLS, security headers, cookies, CORS, exposed files, leaked keys, vulnerable JavaScript libraries and WordPress plugins.',
    command: 'caliper example.com',
  },
  {
    id: 'email',
    title: 'Email and DNS',
    text: 'Checks SPF, DMARC, DKIM, CAA, DNSSEC and MTA-STS to see whether email can be faked in the domain’s name. No mail is sent.',
    command: 'caliper recon example.com',
  },
  {
    id: 'network',
    title: 'Office networks',
    text: 'Lists the devices and services on a private range, and flags Telnet, FTP, Remote Desktop, VNC and reachable databases. It never tries a password.',
    command: 'caliper network 192.168.1.0/24 --out client.caliper.json',
  },
  {
    id: 'apk',
    title: 'Android apps',
    text: 'Inspects an APK for manifest, permission and hardcoded-secret risks.',
    command: 'caliper apk app.apk',
  },
  {
    id: 'cloud',
    title: 'Cloud and infrastructure as code',
    text: 'Checks Terraform, Docker, Kubernetes and Firebase files offline, or reads the settings of cloud resources you name. Changes nothing.',
    command: 'caliper cloud-audit --iac ./infra',
  },
  {
    id: 'auth',
    title: 'Access between accounts',
    text: 'Compares what two signed-in users and a visitor can read, to find data shown to the wrong person. Sends GET requests only.',
    command: 'caliper auth-diff https://example.com --authorized-by "Owner"',
  },
  {
    id: 'gate',
    title: 'CI gates',
    text: 'Passes or fails a build on the project’s grade, score or findings, with a GitHub Action included.',
    command: 'caliper gate example.com.caliper.json --min-grade B',
  },
  {
    id: 'proof',
    title: 'Signed proof',
    text: 'Signs a certificate of the results with Ed25519. Anyone holding the public key can check it offline.',
    command: 'caliper proof sign example.com.caliper.json --out proof.json',
  },
];

export interface CoreSkill {
  name: string;
  /** Where it was used, so every skill can be traced. */
  from: string;
}

export const CORE_SKILLS: CoreSkill[] = [
  { name: 'Rust', from: 'Caliper, Crucible, Canopy' },
  { name: 'Automated security auditing', from: 'Caliper: web, email and DNS, network' },
  { name: 'CVSS v3.1 and vulnerability assessment', from: 'Caliper, Cybersecurity Automation' },
  { name: 'OWASP Top 10 and auth hardening', from: 'Google Developer Group, Complete Cinema' },
  { name: 'Wireshark', from: 'Google Developer Group' },
  { name: 'Burp Suite', from: 'Google Developer Group' },
  { name: 'PTES and STRIDE threat modelling', from: 'Cybersecurity Automation' },
  { name: 'Nmap and TCP recon', from: 'Cybersecurity Automation' },
  { name: 'Kali Linux and Nessus', from: 'Cybersecurity Automation' },
];

export interface SkillGroup {
  id: string;
  title: string;
  from: string;
  items: string[];
}

export const ACCESSORY_SKILLS: SkillGroup[] = [
  {
    id: 'web',
    title: 'UI/UX and web engineering',
    from: 'Social Conclave, Complete Cinema, this site',
    items: ['TypeScript', 'React', 'Vite', 'WebGL2 / GLSL', 'UI/UX design', 'Responsive, mobile-first systems', 'HTML & CSS'],
  },
  {
    id: 'backend',
    title: 'Backend and data',
    from: 'Complete Cinema, Tech Mahindra, Cybersecurity Automation',
    items: ['Node.js', 'Python', 'Flask', 'PHP', 'MySQL', 'SQLite', 'Hardened REST APIs'],
  },
  {
    id: 'systems',
    title: 'Systems, compilers, ML and DSP',
    from: 'bolt-lang, Vocal Pitch Corrector, Cybersecurity Automation',
    items: ['C / C++', 'Lexers, parsers and interpreters', 'Web Workers', 'MATLAB / DSP', 'Scikit-learn'],
  },
];

/** Exactly the roles on LinkedIn, newest first. */
export const EXPERIENCE: ExperienceEntry[] = [
  {
    id: 'carapace',
    org: 'Carapace',
    kind: 'Self-employed',
    role: 'Founder',
    period: 'Dec 2026 – Present',
    current: true,
    location: 'Mumbai, Maharashtra, India · On-site',
    summary: 'Building automated web, email and network security for businesses, in Rust.',
    highlights: [
      'Caliper measures: a source-available auditing engine with a command line tool, a native desktop app and CVSS v3.1 reports.',
      'Crucible fixes: in-house automated remediation, from an approved plan.',
      'Canopy guards: in-house, in testing and not for sale.',
    ],
    stack: ['Rust', 'Web security', 'Email and DNS security', 'Network security', 'CVSS v3.1'],
    url: 'https://www.carapacesystems.com',
  },
  {
    id: 'social-conclave',
    org: 'Social Conclave',
    role: 'Tech Executive',
    period: 'Sep 2026 – Present',
    current: true,
    location: 'Mumbai, Maharashtra, India',
    summary: 'Leading tech for NMIMS MPSTME’s flagship social impact conference.',
    highlights: [
      'Build and run the conference web platform.',
      'Coordinate live registrations, digital operations and production deployments.',
      'Keep the front end fast and accessible on desktop and mobile.',
    ],
    stack: ['HTML & CSS', 'Web architecture', 'Accessibility', 'Digital operations'],
  },
  {
    id: 'gdg',
    org: 'Google Developer Group on Campus SVKM NMIMS MPSTME Mumbai',
    kind: 'Part-time',
    role: 'Cybersecurity Executive',
    period: 'Aug 2026 – Present',
    current: true,
    location: 'Mumbai, Maharashtra, India · Hybrid',
    summary: 'Leading the group’s cybersecurity work.',
    highlights: [
      'Run secure coding workshops built around the OWASP Top 10.',
      'Analyse network and web traffic with Wireshark and Burp Suite.',
      'Harden event platforms and review members’ projects for weak spots.',
    ],
    stack: ['OWASP Top 10', 'Wireshark', 'Burp Suite', 'Secure coding'],
  },
  {
    id: 'complete-cinema',
    org: 'Complete Cinema',
    kind: 'Part-time',
    role: 'Web Developer',
    period: 'Aug 2025 – Jul 2026',
    location: 'Mumbai, Maharashtra, India · Hybrid',
    summary: 'Worked on a production digital media platform, from interface design to authentication.',
    highlights: [
      'Designed user experience and interfaces, and shipped media-heavy pages with zero layout shift.',
      'Built on Node.js, PHP and WordPress, with MySQL query optimisation and content caching.',
      'Hardened authentication and added server-side validation to form endpoints.',
    ],
    stack: ['User Experience (UX)', 'User Interface Design', 'Node.js', 'PHP', 'WordPress', 'MySQL'],
  },
  {
    id: 'tech-mahindra',
    org: 'Tech Mahindra',
    kind: 'Internship',
    role: 'Intern',
    period: 'Jul 2023',
    location: 'Mumbai, Maharashtra, India · On-site',
    summary: 'Software engineering internship working with Node.js.',
    highlights: [],
    stack: ['Node.js'],
  },
];

/** The lab audit's findings, worst first, with the port each one was found on (outputs/nessus_report.csv in the repository). */
export const FINDINGS: { score: string; name: string; plain: string; port: number; id: string }[] = [
  { score: '9.8', name: 'vsftpd backdoor', plain: 'a backdoor, built in', port: 21, id: 'CVE-2011-2523' },
  { score: '9.8', name: 'distcc command execution', plain: 'runs any command it is sent', port: 3632, id: 'CVE-2004-2687' },
  { score: '7.5', name: 'Heartbleed', plain: 'leaks what is in memory', port: 443, id: 'CVE-2014-0160' },
  { score: '7.5', name: 'Open DNS zone transfer', plain: 'hands over the whole map', port: 53, id: 'No CVE' },
  { score: '5.3', name: 'Telnet logins in plain text', plain: 'passwords in plain text', port: 23, id: 'CVE-1999-0619' },
];

export const PROJECTS: ProjectEntry[] = [
  {
    id: 'threat-detection',
    title: 'Cybersecurity Automation',
    domain: 'Pentest audit · Security tooling · ML',
    tagline:
      'I wrote my own recon and threat-intel tools, audited a deliberately vulnerable lab network end to end, and hardened a Flask API against a full threat model.',
    shortSummary:
      'Custom recon and ML threat-detection suite, full PTES lab audit, and a STRIDE-hardened Flask API.',
    architecture:
      'Three modules. Python tooling: a multithreaded TCP port scanner with banner grabbing, a log enricher that drops private IP ranges and geo-resolves public ones, a VirusTotal v3 lookup with an offline mock mode, and a detector comparing a supervised Random Forest with an unsupervised Isolation Forest. A PTES audit of an isolated Kali, BIND9 and Metasploitable 2 lab (Nmap, DNS enumeration, Nessus). And a Flask API designed around STRIDE: bcrypt hashing, constant-time token checks, parameterized SQL, sliding-window rate limiting and sanitized errors. 53 pytest tests, with Bandit and CodeQL in CI.',
    highlights: [
      'Audited an isolated lab to PTES and found the vsftpd 2.3.4 backdoor and a distcc RCE (both CVSS 9.8), Heartbleed and an open DNS zone transfer.',
      'Benchmarked a Random Forest threat detector (96.7% accuracy) against an unsupervised Isolation Forest on 5,000 events.',
      'Hardened a Flask API with bcrypt, constant-time token checks, parameterized SQL and rate limiting, backed by 53 tests and SAST in CI.',
    ],
    stack: ['Python', 'Nmap', 'Nessus', 'Scikit-learn', 'Flask', 'VirusTotal v3'],
    metric: { value: '9.8', label: 'Critical CVSS found' },
    repoUrl: 'https://github.com/4aru5h/Cybersecurity-Automation-And-Intelligent-Threat-Detection',
    modes: [
      {
        id: 'recon',
        label: 'Recon',
        summary: 'Nmap SYN scan with service and OS detection against the Metasploitable 2 target.',
        telemetry: 'PTES AUDIT · 192.168.56.0/24 · ISOLATED LAB',
        code: [
          '$ nmap -sS -sV -O -p 21,22,23,25,53,80 192.168.56.20',
          'PORT    SERVICE  VERSION',
          '21/tcp  ftp      vsftpd 2.3.4',
          '22/tcp  ssh      OpenSSH 4.7p1',
          '23/tcp  telnet   Linux telnetd',
          '80/tcp  http     Apache httpd 2.2.8',
        ],
      },
      {
        id: 'findings',
        label: 'Findings',
        summary: 'Nessus results checked by hand and ranked by CVSS, each with a fix. One scanner flag was verified as a false positive.',
        telemetry: '2 CRITICAL · 2 HIGH · 1 MEDIUM',
        code: [
          'CVE-2011-2523  vsftpd backdoor RCE    9.8  CRITICAL',
          'CVE-2004-2687  distccd command exec   9.8  CRITICAL',
          'CVE-2014-0160  OpenSSL Heartbleed     7.5  HIGH',
          'N/A            DNS zone transfer      7.5  HIGH',
          'CVE-1999-0619  Telnet plaintext auth  5.3  MEDIUM',
        ],
      },
      {
        id: 'ml',
        label: 'Detector',
        summary: 'Supervised vs. unsupervised detection on an imbalanced set (85% benign, 15% malicious).',
        telemetry: 'RANDOM FOREST · 96.7% ACCURACY · F1 0.88',
        code: [
          '$ python3 ml_threat_detector.py --benchmark   # 5,000 samples',
          'model             accuracy  precision  recall  f1',
          'Random Forest     0.9670    0.9333     0.8400  0.8842',
          'Isolation Forest  0.8420    0.4733     0.4733  0.4733',
        ],
      },
    ],
  },
  {
    id: 'bolt-lang',
    title: 'bolt-lang',
    domain: 'Programming language · Browser playground',
    tagline:
      'A small dynamically typed language I built from scratch in TypeScript to understand how lexers, parsers and interpreters actually work. You can write and run it in the browser playground.',
    shortSummary:
      'Hand-written dynamically typed language in TypeScript with a sandboxed Monaco browser playground.',
    architecture:
      'Source goes through a hand-written lexer (escape sequences, line and column tracking), a recursive descent parser that uses operator precedence climbing to build a typed AST with source positions, and a tree-walking interpreter with scope environment chains and a 200,000-step safety limit. The playground runs it on Monaco inside a Web Worker sandbox and streams output to a terminal.',
    highlights: [
      'Hand-written lexer, recursive descent parser and tree-walking interpreter, no parser generators.',
      'Functions with def and give, if / elif / else, five loop forms with break and continue, arrays and async input().',
      'Monaco playground runs code in a Web Worker with a step limit, so infinite loops cannot freeze the tab; 33 Vitest tests.',
    ],
    stack: ['TypeScript', 'Interpreters', 'Monaco', 'Web Workers', 'Vitest'],
    metric: { value: '33', label: 'Vitest tests' },
    repoUrl: 'https://github.com/4aru5h/bolt-lang',
    liveUrl: 'https://boltlang.vercel.app',
    liveLabel: 'Try the playground',
    modes: [
      {
        id: 'source',
        label: 'Source',
        summary: 'Recursive factorial in bolt-lang: def declares a function, give returns, emit prints.',
        telemetry: 'DYNAMIC TYPES · NO PARENS ON CONDITIONS',
        code: [
          'def factorial(n) {',
          '    if n <= 1 {',
          '        give 1;',
          '    }',
          '    give n * factorial(n - 1);',
          '}',
          'emit(factorial(5));   # 120',
        ],
      },
      {
        id: 'pipeline',
        label: 'Pipeline',
        summary: 'Four stages, each written by hand, ending in an isolated Web Worker.',
        telemetry: 'LEXER → PARSER → AST → INTERPRETER',
        code: [
          '[Lexer]        chars, escapes, line/column',
          '[Parser]       recursive descent, precedence climbing',
          '[AST]          typed nodes with source positions',
          '[Interpreter]  scope chains, 200,000-step limit',
          '[Worker]       sandboxed, streams to the terminal',
        ],
      },
      {
        id: 'loops',
        label: 'Loops',
        summary: 'Five loop forms, all supporting break and continue.',
        telemetry: 'FOR · FOR-IN · REPEAT · WHILE · LOOP',
        code: [
          'for i in 0..5 { emit(i); }',
          'for item in ["alpha", "beta"] { emit(item); }',
          'repeat 3 { emit("iteration"); }',
          'while n < 3 { n += 1; }',
          'loop { counter += 1; if counter > 4 { break; } }',
        ],
      },
    ],
  },
  {
    id: 'vocal-pitch-corrector',
    title: 'Vocal Pitch Corrector',
    domain: 'Digital signal processing · MATLAB',
    tagline:
      'Auto-tune built from first principles. Every stage is written by hand in base MATLAB, with no Signal Processing or Audio Toolbox, and it comes with a desktop app to hear the before and after.',
    shortSummary:
      'Toolbox-free auto-tune in base MATLAB using YIN pitch tracking, Wiener denoising, and TD-PSOLA.',
    architecture:
      'A nine-stage chain: input conditioning (mono downmix, DC removal, normalisation), STFT noise estimation with a decision-directed Wiener gate, zero-phase Butterworth band-pass filters designed with the bilinear transform, YIN pitch detection with FFT autocorrelation and parabolic interpolation, MIDI scale snapping with a 15-cent hysteresis band, IIR retune-speed smoothing, and TD-PSOLA resynthesis that keeps formants intact.',
    highlights: [
      'Cut mean pitch error on a detuned four-note vocal demo from 29.23 to 2.50 cents (91.4% less).',
      'Processes 10 seconds of audio in 1.4 seconds, more than 7× faster than real time.',
      '38 unit and integration tests, plus a desktop app with waveform, pitch contour, spectrogram and A/B/C playback.',
    ],
    stack: ['MATLAB', 'YIN', 'TD-PSOLA', 'Wiener filter', 'STFT'],
    metric: { value: '91.4%', label: 'Pitch error cut' },
    repoUrl: 'https://github.com/4aru5h/sns-vocal-pitch-corrector',
    modes: [
      {
        id: 'yin',
        label: 'Pitch',
        summary: 'YIN finds the period of the voice; normalising the difference function stops octave errors.',
        telemetry: "CMNDF d'(tau) < 0.15 · PARABOLIC INTERP",
        code: [
          'r     = real(ifft(abs(fft(x, nfft)).^2));  % fast autocorrelation',
          'dn    = d ./ (cumsum(d) ./ (1:numel(d)));    % CMNDF',
          'tau   = find(dn < 0.15, 1, "first");',
          'f0    = fs / (tau + delta);                 % parabolic refinement',
        ],
      },
      {
        id: 'retune',
        label: 'Retune',
        summary: 'Snap to the nearest note in key, then glide there at the chosen retune speed.',
        telemetry: '15-CENT HYSTERESIS · FIRST-ORDER IIR',
        code: [
          'm      = 69 + 12 * log2(f0 / 440);       % Hz -> MIDI',
          'target = snap_to_scale(m, key, 0.15);    % 15-cent deadband',
          'beta   = exp(-dt / tau_retune);',
          'p(i)   = beta * p(i-1) + (1 - beta) * target(i);',
        ],
      },
      {
        id: 'results',
        label: 'Results',
        summary: 'Measured on the detuned, vibrato-modulated C4-E4-G4-A4 demo phrase.',
        telemetry: '38 TESTS · NO TOOLBOXES',
        code: [
          '>> run_demo',
          'mean pitch error   29.23 -> 2.50 cents   (91.4% less)',
          'runtime            10 s audio in 1.4 s   (>7x real time)',
          '>> run_tests',
          '38 unit + integration tests',
        ],
      },
    ],
  },
];
