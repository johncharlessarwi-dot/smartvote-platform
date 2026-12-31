<img align="right" width="120" height="120" alt="John Charles Sarwi" style="border-radius: 50%; object-fit: cover;" src="https://avatars.githubusercontent.com/u/263143496?v=4" />


[![Proprietary License](https://img.shields.io/badge/license-Proprietary-red.svg)](LICENSE)
<p align="center">
  <br />
  <a href="https://wa.me/255698170989">Chat na John kwenye WhatsApp · +255 698 170 989</a>
</p>

<div align="center">
  <img src="assets/readme/project-motion.svg" width="100%" alt="SMARTVOTE animated overview banner" />
</div>

 
<div align="center">

<img src="https://img.shields.io/badge/AI-Powered-8A2BE2?style=for-the-badge&logo=google&logoColor=white" alt="AI powered" />
<img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
<img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
<img src="https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
<img src="https://img.shields.io/badge/Express-Backend-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />

<br/><br/>

**A multi-tenant election-management platform with database-backed organization accounts, election workflows, encrypted ballot submission, post-election tallying and FREE-plan controls.**

[Explore Repository](https://github.com/johncharlessarwi-dot/smartvote-platform) · [Report a Bug](https://github.com/johncharlessarwi-dot/smartvote-platform/issues) · [Request a Feature](https://github.com/johncharlessarwi-dot/smartvote-platform/issues)

</div>

---

## ⚡ The Vision

SmartVote AI explores how modern software and artificial intelligence can improve election administration, simplify election workflows, and make election information easier to understand.

The project combines a modern web interface with AI-assisted functionality to explore a more accessible and transparent digital election experience.

<div align="center">

<img src="https://media.giphy.com/media/L8K62iTDkzGX6/giphy.gif" width="75%" alt="Animated technology visualization" />

</div>

## ✨ Core Platform Concepts

<table>
<tr>
<td width="50%">

### 🗳️ Digital Voting
- Digital voting workflow concepts
- Voter-facing user experiences
- Clear election navigation
- Election participation interfaces

</td>
<td width="50%">

### 🧠 Artificial Intelligence
- AI-assisted election information
- Natural-language interactions
- Election data interpretation
- Intelligent assistant concepts

</td>
</tr>
<tr>
<td width="50%">

### 📊 Election Analytics
- Results visualization concepts
- Election statistics
- Participation insights
- Data-driven reporting

</td>
<td width="50%">

### 🔐 Security & Trust
- Authentication design considerations
- Role-based access concepts
- Data validation
- Auditability and integrity principles

</td>
</tr>
</table>

> **Implementation boundary:** Organization identity, email verification, sessions, tenant membership, MFA, draft elections, voter eligibility, candidate review, encrypted ballot submission, duplicate-vote prevention, aggregate tallying and FREE-plan limits have implementation and test coverage. Real-world election use still requires production configuration, operational validation and independent election-security review. A successful build is not a security certification.

---

## 🎬 Animated Project Showcase

<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=500&size=18&duration=2200&pause=500&color=7C3AED&center=true&vCenter=true&width=700&lines=01+%2F+Modern+Frontend+Experience;02+%2F+AI-Assisted+Interactions;03+%2F+Election+Data+Visualization;04+%2F+Security-Conscious+Architecture;05+%2F+Continuous+Innovation" alt="Animated project showcase" />

</div>

### 🛠️ Technology Stack

<div align="center">

| Technology | Purpose |
|---|---|
| React 19 | Component-based user interface |
| TypeScript 5.8 | Type-safe application development |
| Vite 6 | Development server and build tooling |
| Express 5 | Database-backed API runtime |
| PostgreSQL + Prisma 6 | Persistent tenant, election and ballot data |
| Tailwind CSS 4 | Utility-first styling |
| Google GenAI SDK | Gemini AI integration |
| Motion | Interface animation |
| Lucide React | Icon library |

</div>

<div align="center">

<img src="https://skillicons.dev/icons?i=react,typescript,vite,tailwind,nodejs,express,git,github&perline=8" alt="Technology icons" />

</div>

*Technology icons are provided by an external image service.*

---

## 🧩 How the Platform Fits Together

```mermaid
flowchart TD
    A["👤 User"] --> B["🌐 SmartVote AI Interface"]
    B --> C["⚙️ Application Logic"]
    C --> D["🗳️ Election Workflows"]
    C --> E["🧠 AI Assistance"]
    C --> F["📊 Analytics & Reporting"]
    D --> G["🔐 Validation & Access Controls"]
    E --> H["🤖 Gemini API"]
    F --> I["📈 Election Insights"]
    G --> J["Election Data Layer"]
```

The diagram represents a conceptual architecture. Actual connections, persistence, and security controls depend on the implementation in the repository.

---

## 🚀 Getting Started

### Prerequisites

- Node.js and npm
- Git
- A Google Gemini API key if the AI functionality is enabled

### 1. Clone the repository

```bash
git clone https://github.com/johncharlessarwi-dot/smartvote-platform.git
cd smartvote-platform
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy `.env.example` to `.env`. Configure PostgreSQL, the public HTTPS application URL and origin, transactional email, MFA encryption and two independent ballot keys. Gemini is optional for core identity and election workflows.

Never commit real credentials or cryptographic keys to GitHub.

### 4. Validate and migrate the database

```bash
npm run db:validate
npm run db:migrate:deploy
```

### 5. Bootstrap the first organization

Set the one-time `BOOTSTRAP_ORG_*` and `BOOTSTRAP_ADMIN_*` variables securely, then run `npm run bootstrap:tenant` against a new empty database. Remove those variables immediately after success. Enroll owner/admin MFA before privileged election operations.

### 6. Start the development server

```bash
npm run dev
```

Use the scripts defined in `package.json` as the source of truth for available development, build, and test commands.
---

## 🚦 Production readiness

See the [FREE-tier go-live checklist](docs/production/GO-LIVE-CHECKLIST.md) for required environment variables, database bootstrap, readiness checks, acceptance tests and release gates. The `/api/ready` endpoint checks configuration and database connectivity without returning secret values. It does not send a test email or certify election security.

## 🔒 Security Comes First

Election-related software needs much stronger safeguards than a typical demonstration application.

- **Identity:** Establish reliable authentication and eligibility checks.
- **Authorization:** Enforce permissions on the server, not only in the interface.
- **Integrity:** Protect election records against unauthorized changes.
- **Auditability:** Maintain appropriate, tamper-resistant audit records.
- **Privacy:** Minimize personal data and protect sensitive voter information.
- **AI boundaries:** AI-generated explanations must never be treated as authoritative election results.
- **Testing:** Test security, accessibility, failure recovery, and edge cases.

**Production warning:** Do not use this project to conduct a real election without independent security assessment, appropriate legal and operational review, and verified election-integrity safeguards.

---

## 🗺️ Development Roadmap

<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=19&duration=2500&pause=700&color=00D4FF&center=true&vCenter=true&width=650&lines=Explore.+Build.+Test.+Improve.;The+future+of+digital+governance.;One+feature+at+a+time." alt="Animated roadmap heading" />

</div>

- [x] Database-backed organization identity, sessions and tenant membership
- [x] MFA, account recovery, invitations and audit events
- [x] Draft election, voter eligibility and candidate approval workflows
- [x] Encrypted ballot submission, duplicate-vote prevention and aggregate tally checks
- [x] FREE-plan usage limits and enforcement
- [ ] Complete production environment setup and operational validation
- [ ] Complete accessibility, load, backup/restore and incident-recovery exercises
- [ ] Complete independent election-security and cryptographic review before real-world use

---

## 📂 Project Structure

The exact folder layout may evolve. Review the current repository before relying on this example.

```text
smartvote-platform/
├── src/                 # Frontend application source
├── public/              # Public static assets
├── server/              # Backend code, if present
├── package.json         # Project scripts and dependencies
├── tsconfig.json        # TypeScript configuration
├── vite.config.ts       # Vite configuration
└── README.md            # Project documentation
```

---

## 🌍 Why SmartVote AI?

Technology should make complex processes easier to understand, improve access to information, and support responsible decision-making.

SmartVote AI is an exploration of those principles through modern web development, AI-assisted interaction, and election-management concepts.

<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=20&duration=2600&pause=700&color=00D4FF&center=true&vCenter=true&width=750&lines=Technology+with+Purpose.;Innovation+with+Responsibility.;Better+Tools.+Clearer+Information.;Building+for+a+More+Connected+Future." alt="Animated mission statement" />

</div>

---

## 👨‍💻 Project Creator

<div align="center">

### **John Charles Sarwi**

Software Developer · Computer Science Student · Founder of JOHN ONLINE SERVICES AND APPLICATIONS

[![GitHub](https://img.shields.io/badge/GitHub-johncharlessarwi--dot-181717?style=for-the-badge&logo=github)](https://github.com/johncharlessarwi-dot)
[![SmartVote AI](https://img.shields.io/badge/Project-SmartVote_AI-6C2BD9?style=for-the-badge&logo=github)](https://github.com/johncharlessarwi-dot/smartvote-platform)

**Designed to explore smarter election workflows through technology and responsible AI.**

</div>

---

<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:00D4FF,50:123C69,100:050816&height=120&section=footer" width="100%" alt="Decorative animated footer banner" />

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=16&duration=3000&pause=900&color=00D4FF&center=true&vCenter=true&width=650&lines=Thanks+for+visiting+SmartVote+AI!;Star+the+repository+if+you+find+it+useful.;Keep+learning.+Keep+building.+Keep+innovating." alt="Animated thank-you message" />

**⭐ Explore the code. Share feedback. Help improve the project.**

<sub>Created by JOHN ONLINE SERVICES AND APPLICATIONS</sub>

</div>

## Developer portfolio

Explore the developer's other software projects and professional profile: [John Charles Sarwi — Software Developer in Tanzania](https://john-charles-sarwi-portfolio.vercel.app/).

---

## SaaS identity foundation

The repository now contains an incremental PostgreSQL/Prisma identity foundation for multi-tenant organizations (universities, companies and NGOs). See [Identity and Tenant Setup](docs/saas/IDENTITY-AND-TENANT-SETUP.md) for environment configuration, migrations and one-time owner bootstrap. See [Tenant Election Management](docs/saas/ELECTION-MANAGEMENT.md) for the draft election, position, voter eligibility and candidate workflow boundaries.

**Current release boundary:** organization sign-in, database-backed sessions, tenant membership verification, draft election CRUD and position management are implemented behind PostgreSQL. Draft voter eligibility import and candidate application/review are implemented. Organization invitations, member management and one-time invitation acceptance are now available, with manual secure token delivery. Election activation, ballot casting, verified results, billing, automated email delivery, password recovery and MFA are not yet production-enabled. Legacy demo API routes return `503 MODULE_NOT_READY` in production. Do not use this release for a real election.

---

## 🎉 Welcome 2027

<p align="center">
  <img src="https://cdn.pixabay.com/animation/2026/12/04/01/50/01-50-50-768_512.gif" alt="Animated Happy New Year 2027 celebration" width="280" />
</p>

<p align="center"><sub>2027 New Year animation by <a href="https://pixabay.com/gifs/new-year-happy-new-year-festivity-29499/">MissKaLem on Pixabay</a> · Pixabay Content License</sub></p>
