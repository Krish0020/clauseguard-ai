import type { AuditReport, SampleContract } from '../types/audit';
import { calculateRiskScore } from '../utils/riskEngine';
import {
  COMPLIANCE_JURISDICTIONS,
  runSecurityFirewall,
  verifyClauseCitations,
} from '../utils/securityAndGovernance';

export const SAMPLE_CONTRACTS: SampleContract[] = [
  {
    id: 'sample-swe-offer',
    title: 'Junior Software Engineer Offer Letter',
    subtitle: 'TechNova Solutions · 2-Yr Bond, 90-Day Notice & Broad IP',
    documentType: 'employment_offer',
    userRole: 'candidate_employee',
    jurisdiction: 'india_labor_contract',
    counterpartyName: 'TechNova Solutions Pvt. Ltd.',
    text: `OFFER OF EMPLOYMENT — TECHNOVA SOLUTIONS PVT. LTD.

Date: December 1, 2026
Candidate Contact: candidate.demo@example.com | Phone: +91 98765 43210 | PAN: ABCDE1234F
Position: Junior Software Engineer (Python & AI Systems)
Annual CTC: INR 6,50,000 (including INR 1,20,000 performance variable payable solely at management discretion)

1. PROBATION & CONFIRMATION
You will serve an initial probation period of 6 months, which may be extended indefinitely at the Company's sole discretion without prior written reason.

2. SERVICE BOND & LIQUIDATED DAMAGES
In consideration of onboarding and internal orientation, you agree to serve the Company continuously for a minimum period of twenty-four (24) months from your joining date. If you resign or are terminated for any reason prior to completing 24 months, you shall pay liquidated damages of INR 2,50,000 (Two Lakh Fifty Thousand Rupees) within 7 days, and the Company reserves the right to withhold relieving and experience letters until full payment is received.

3. NOTICE PERIOD & TERMINATION
Post-probation, you are required to provide ninety (90) calendar days written notice prior to resignation, with no option for notice-period buyout. Conversely, the Company may terminate your employment at any time with fifteen (15) days notice or salary in lieu thereof without assigning any cause.

4. INTELLECTUAL PROPERTY ASSIGNMENT
All inventions, software code, scripts, open-source contributions, side projects, algorithms, and designs conceived or created by you during the term of employment—whether created during working hours, on personal time, or using personal equipment—shall automatically become the sole and perpetual property of the Company.

5. POST-EMPLOYMENT NON-COMPETE
For a period of eighteen (18) months following separation, you shall not join, consult for, or build any software product for any company operating in artificial intelligence, enterprise SaaS, or IT services anywhere in India or globally.

6. BENEFITS & LEAVE
You will be covered under the Company Group Health Insurance policy of INR 5,00,000 and entitled to 21 days of paid annual leave plus public holidays.`,
  },
  {
    id: 'sample-freelance-msa',
    title: 'Freelance Web App Development Agreement',
    subtitle: 'Apex Retail Studio · Net-60, Unlimited Revisions & Uncapped Liability',
    documentType: 'freelance_contract',
    userRole: 'freelancer_vendor',
    jurisdiction: 'global_cross_border_remote',
    counterpartyName: 'Apex Retail Studio',
    text: `INDEPENDENT CONTRACTOR SOFTWARE DEVELOPMENT AGREEMENT

Between: Apex Retail Studio ("Client") and Independent Developer ("Contractor")
Project Fee: USD 4,500 fixed fee for full-stack e-commerce web platform and AI search feature.

1. SCOPE & REVISIONS
Contractor shall design, develop, and deploy the platform according to Client's evolving business requirements. Contractor agrees to provide unlimited revisions and feature adjustments until Client provides final written sign-off at Client's sole satisfaction.

2. PAYMENT TERMS
No advance deposit is payable. 100% of the Project Fee shall be invoiced only upon Final Acceptance and paid within sixty (60) days of invoice approval (Net-60). If Client pauses or cancels the project at any stage, no partial milestone payment shall be owed.

3. INTELLECTUAL PROPERTY & PRE-EXISTING TOOLS
Upon commencement of work, all code, reusable utility libraries, templates, and know-how used or created by Contractor automatically transfer to Client worldwide in perpetuity, even prior to payment receipt.

4. LIABILITY & INDEMNIFICATION
Contractor agrees to indemnify and hold Client harmless from any direct, indirect, consequential, or lost-profit damages arising from software bugs, third-party API downtime, or security incidents, with no financial cap on liability.

5. CONFIDENTIALITY
Contractor shall maintain strict confidentiality over Client business data and credentials for 3 years following project completion.`,
  },
  {
    id: 'sample-rent-lease',
    title: '11-Month Residential Rental Agreement',
    subtitle: 'Prestige Residency · Lock-in Forfeiture & Unclear Deposit Deductions',
    documentType: 'rental_lease',
    userRole: 'tenant',
    jurisdiction: 'india_labor_contract',
    counterpartyName: 'Mr. Rajesh Verma (Landlord)',
    text: `RESIDENTIAL LEAVE AND LICENSE AGREEMENT (11 MONTHS)

Premises: Flat 402, Prestige Residency, Bengaluru
Monthly Rent: INR 28,000 | Security Deposit: INR 1,50,000 (Interest-Free)

1. LOCK-IN PERIOD & EARLY EXIT
The Tenant is bound by a strict 9-month lock-in period. Should the Tenant vacate for any reason during the lock-in period, the Tenant shall forfeit the entire security deposit of INR 1,50,000 and remain liable for rent for the remaining lock-in months. The Landlord may terminate the agreement at any time with 30 days notice.

2. SECURITY DEPOSIT REFUND & DEDUCTIONS
The Landlord shall refund the security deposit within 90 days after handover, after deducting 1.5 months of rent automatically for mandatory repainting and deep cleaning, plus any other wear-and-tear or repair charges determined solely by the Landlord without requiring receipts.

3. RENT ESCALATION & LATE FEE
Late rent after the 3rd of each month attracts a penalty of INR 500 per day. Upon renewal, rent increases by 12% automatically.

4. MAINTENANCE & INSPECTION
Major structural, plumbing, and electrical repairs shall be borne by the Tenant regardless of building age. The Landlord reserves the right to enter and inspect the premises at any time without prior notice.`,
  },
];

const RAW_SEEDED_AUDITS: AuditReport[] = [
  {
    id: 'seed-audit-swe-offer',
    documentTitle: 'Junior Software Engineer Offer Letter',
    documentType: 'employment_offer',
    userRole: 'candidate_employee',
    jurisdiction: 'india_labor_contract',
    counterpartyName: 'TechNova Solutions Pvt. Ltd.',
    createdAt: '2026-12-12T09:15:00.000Z',
    sourceKind: 'sample',
    sourceFileName: 'TechNova_SWE_Offer_2026.pdf',
    wordCount: 312,
    riskScore: 86,
    verdictLevel: 'high_risk',
    verdictLabel: 'High Risk — Revise Before Signing',
    executiveSummary:
      'This offer letter contains several aggressive, one-sided restrictions that go well beyond standard industry terms in India. Most critically, it binds you to a 24-month INR 2.5L exit penalty, claims ownership over your personal side projects and open-source work, and imposes a 90-day exit notice while letting the company terminate you in 15 days.',
    topTakeaways: [
      'A 24-month INR 2,50,000 training bond with relieving-letter withholding creates severe career lock-in.',
      'The IP clause claims ownership over code written on your own time and personal laptop.',
      'The 90-day vs. 15-day notice asymmetry makes future job switches significantly harder.',
      '18.5% of the stated CTC (INR 1,20,000) is fully discretionary variable pay with no guaranteed payout formula.',
    ],
    keyObligations: [
      { label: 'Service Lock-in', value: '24 Months', note: 'INR 2,50,000 penalty on early exit' },
      { label: 'Your Notice Period', value: '90 Days', note: 'No buyout option; employer notice is only 15 days' },
      { label: 'Non-Compete Window', value: '18 Months', note: 'Broad global IT/AI restriction post-exit' },
      { label: 'Guaranteed Fixed Pay', value: 'INR 5.30 LPA', note: 'INR 1.20L of INR 6.50L CTC is discretionary variable' },
    ],
    clauses: [
      {
        id: 'swe-c1',
        sectionRef: 'Clause 2',
        title: '24-Month Service Bond & INR 2.5L Exit Penalty',
        category: 'Financial Penalty',
        severity: 'critical',
        verbatimQuote:
          'If you resign or are terminated for any reason prior to completing 24 months, you shall pay liquidated damages of INR 2,50,000 within 7 days, and the Company reserves the right to withhold relieving and experience letters until full payment is received.',
        plainExplanation:
          'You would owe ₹2.5 lakh even if the company terminates you, and withholding relieving letters can block your next employer’s background check.',
        financialOrLegalImpact:
          'Creates a ₹2,50,000 financial trap equal to nearly 6 months of fixed take-home salary.',
        suggestedCounterClause:
          'Remove the blanket 24-month bond; if external paid certification training is provided, cap reimbursement strictly to documented third-party training costs pro-rated over 12 months, applicable only upon voluntary resignation and never upon employer-initiated termination.',
      },
      {
        id: 'swe-c2',
        sectionRef: 'Clause 4',
        title: 'Personal Time & Open-Source IP Seizure',
        category: 'Intellectual Property',
        severity: 'critical',
        verbatimQuote:
          'All inventions, software code, scripts, open-source contributions, side projects, algorithms, and designs conceived or created by you during the term of employment—whether created during working hours, on personal time, or using personal equipment—shall automatically become the sole and perpetual property of the Company.',
        plainExplanation:
          'Anything you build on weekends on your personal laptop—including college projects, portfolio apps, or open-source libraries—legally belongs to the company.',
        financialOrLegalImpact:
          'Prevents you from owning personal GitHub projects, indie SaaS tools, or portfolio work built outside work hours.',
        suggestedCounterClause:
          'Company IP ownership applies strictly to work created during working hours, using Company resources/confidential data, or directly competing with Company products. Unrelated personal projects and open-source contributions developed on personal time and equipment remain Employee property.',
      },
      {
        id: 'swe-c3',
        sectionRef: 'Clause 5',
        title: 'Overbroad 18-Month Global Non-Compete',
        category: 'Career Restriction',
        severity: 'critical',
        verbatimQuote:
          'For a period of eighteen (18) months following separation, you shall not join, consult for, or build any software product for any company operating in artificial intelligence, enterprise SaaS, or IT services anywhere in India or globally.',
        plainExplanation:
          'This attempts to bar you from working in virtually the entire software industry for 1.5 years after leaving. While broad post-employment non-competes are generally unenforceable under Section 27 of the Indian Contract Act, signing it still invites legal intimidation.',
        financialOrLegalImpact:
          'Risk of legal notices or intimidation when switching to another tech employer.',
        suggestedCounterClause:
          'Replace the post-employment non-compete with a standard 12-month non-solicitation clause covering active Company clients and employees, plus ongoing confidentiality of proprietary trade secrets.',
      },
      {
        id: 'swe-c4',
        sectionRef: 'Clause 3',
        title: 'Asymmetric 90-Day vs. 15-Day Notice Period',
        category: 'Notice & Termination',
        severity: 'warning',
        verbatimQuote:
          'Post-probation, you are required to provide ninety (90) calendar days written notice prior to resignation, with no option for notice-period buyout. Conversely, the Company may terminate your employment at any time with fifteen (15) days notice.',
        plainExplanation:
          'Most tech companies prefer candidates who can join in 30–60 days. A non-negotiable 90-day notice combined with only 15 days protection for you is heavily imbalanced.',
        financialOrLegalImpact:
          'Reduces interview callbacks later while giving you minimal severance cushion if laid off.',
        suggestedCounterClause:
          'Establish a mutual 60-day (or 30-day) written notice period post-probation for both parties, with an explicit option for pro-rated notice-period buyout upon mutual agreement.',
      },
      {
        id: 'swe-c5',
        sectionRef: 'Clause 1',
        title: 'Indefinite Probation Extension Without Reason',
        category: 'Employment Stability',
        severity: 'warning',
        verbatimQuote:
          'You will serve an initial probation period of 6 months, which may be extended indefinitely at the Company’s sole discretion without prior written reason.',
        plainExplanation:
          'Allowing endless probation extensions keeps you in lower-protection status indefinitely without clear performance milestones.',
        financialOrLegalImpact:
          'Delays confirmation benefits, salary reviews, and standard notice protections.',
        suggestedCounterClause:
          'Probation is 6 months, extendable once by up to 3 months only with written performance feedback provided 15 days prior to the end of the initial term; otherwise confirmation is automatic.',
      },
      {
        id: 'swe-c6',
        sectionRef: 'Clause 6',
        title: 'Group Health Cover & Paid Annual Leave',
        category: 'Benefits',
        severity: 'favorable',
        verbatimQuote:
          'You will be covered under the Company Group Health Insurance policy of INR 5,00,000 and entitled to 21 days of paid annual leave plus public holidays.',
        plainExplanation:
          'Provides solid baseline medical coverage and standard annual leave entitlement from joining.',
        financialOrLegalImpact:
          'Protects against unexpected medical expenses without out-of-pocket premiums.',
        suggestedCounterClause:
          'No revision required — consider confirming whether parents/dependents are included under the policy.',
      },
    ],
    missingProtections: [
      {
        title: 'Clear Variable Pay Criteria & Payout Schedule',
        reason: 'INR 1.2L of your CTC is discretionary without written KPIs or payout dates.',
        recommendedText:
          'Variable compensation shall be evaluated quarterly/annually against written KPIs shared within 30 days of joining and paid within 45 days of each review cycle.',
      },
      {
        title: 'Guaranteed Relieving Letter Timeline',
        reason: 'Protects your ability to complete background verification at future employers.',
        recommendedText:
          'Upon completion of notice and handover of Company assets, the Company shall issue relieving and experience letters along with full-and-final settlement within 30 days.',
      },
    ],
    rawTextPreview:
      'OFFER OF EMPLOYMENT — TECHNOVA SOLUTIONS PVT. LTD. Position: Junior Software Engineer (Python & AI Systems)...',
    fullText: SAMPLE_CONTRACTS[0].text,
  },
  {
    id: 'seed-audit-freelance-msa',
    documentTitle: 'Freelance Web App Development Agreement',
    documentType: 'freelance_contract',
    userRole: 'freelancer_vendor',
    jurisdiction: 'global_cross_border_remote',
    counterpartyName: 'Apex Retail Studio',
    createdAt: '2026-12-11T16:40:00.000Z',
    sourceKind: 'sample',
    sourceFileName: 'Apex_Freelance_Contract.pdf',
    wordCount: 224,
    riskScore: 89,
    verdictLevel: 'high_risk',
    verdictLabel: 'High Risk — Revise Before Signing',
    executiveSummary:
      'This contractor agreement exposes you to extreme financial risk: zero upfront deposit, Net-60 payment only after subjective sign-off, unlimited scope revisions, immediate transfer of your personal reusable code libraries before payment, and uncapped financial liability.',
    topTakeaways: [
      'Never transfer IP before receiving full payment, and explicitly exclude your pre-existing boilerplate/tools.',
      'Unlimited revisions plus Net-60 after "sole satisfaction" can trap you in unpaid work for months.',
      'Uncapped liability for lost profits could cost far more than the $4,500 contract fee.',
    ],
    keyObligations: [
      { label: 'Total Project Fee', value: 'USD 4,500', note: '0% deposit; 100% payable Net-60 after final sign-off' },
      { label: 'Revision Limit', value: 'Unlimited', note: 'Tied to subjective "sole satisfaction"' },
      { label: 'Liability Cap', value: 'Uncapped', note: 'Includes indirect & lost-profit damages' },
      { label: 'Confidentiality', value: '3 Years', note: 'Standard post-project NDA duration' },
    ],
    clauses: [
      {
        id: 'fr-c1',
        sectionRef: 'Clause 2',
        title: 'Zero Deposit, Net-60 & No Kill-Fee',
        category: 'Payment & Cash Flow',
        severity: 'critical',
        verbatimQuote:
          'No advance deposit is payable. 100% of the Project Fee shall be invoiced only upon Final Acceptance and paid within sixty (60) days of invoice approval (Net-60). If Client pauses or cancels the project at any stage, no partial milestone payment shall be owed.',
        plainExplanation:
          'You carry 100% of the work cost upfront and could receive $0 if the client cancels right before launch.',
        financialOrLegalImpact:
          'Up to $4,500 in completely unrecoverable labor plus 60+ day payment delays.',
        suggestedCounterClause:
          'Payment shall be split into milestones: 40% non-refundable deposit prior to kickoff, 30% upon staging delivery, and 30% within 14 days of launch (Net-14). If Client cancels mid-project, all completed milestones plus pro-rated work-in-progress remain payable.',
      },
      {
        id: 'fr-c2',
        sectionRef: 'Clause 4',
        title: 'Uncapped Consequential Liability',
        category: 'Liability & Risk',
        severity: 'critical',
        verbatimQuote:
          'Contractor agrees to indemnify and hold Client harmless from any direct, indirect, consequential, or lost-profit damages arising from software bugs, third-party API downtime, or security incidents, with no financial cap on liability.',
        plainExplanation:
          'You could be sued for tens of thousands of dollars in lost store revenue even if a third-party cloud API goes down.',
        financialOrLegalImpact:
          'Personal financial exposure vastly exceeding the $4,500 project fee.',
        suggestedCounterClause:
          'Contractor’s aggregate liability under this Agreement shall not exceed the total fees actually paid by Client under this Agreement, excluding indirect or consequential lost profits and third-party service outages.',
      },
      {
        id: 'fr-c3',
        sectionRef: 'Clause 3',
        title: 'IP Transfer Before Payment & Seizure of Reusable Tools',
        category: 'Intellectual Property',
        severity: 'critical',
        verbatimQuote:
          'Upon commencement of work, all code, reusable utility libraries, templates, and know-how used or created by Contractor automatically transfer to Client worldwide in perpetuity, even prior to payment receipt.',
        plainExplanation:
          'Gives away your ownership of the deliverables before you get paid and hands over your own reusable helper libraries.',
        financialOrLegalImpact:
          'Loss of payment leverage and inability to reuse your own utility code on future projects.',
        suggestedCounterClause:
          'Ownership of custom project deliverables transfers to Client strictly upon receipt of full payment. Contractor retains ownership of pre-existing libraries, frameworks, and generic utilities, granting Client a perpetual license to use them within the project.',
      },
      {
        id: 'fr-c4',
        sectionRef: 'Clause 1',
        title: 'Unlimited Revisions & Subjective Acceptance',
        category: 'Scope Creep',
        severity: 'warning',
        verbatimQuote:
          'Contractor agrees to provide unlimited revisions and feature adjustments until Client provides final written sign-off at Client’s sole satisfaction.',
        plainExplanation:
          'Allows endless free changes and lets the client delay payment indefinitely by withholding sign-off.',
        financialOrLegalImpact:
          'Severe scope creep turning a 3-week build into 3 months of unpaid maintenance.',
        suggestedCounterClause:
          'Fixed fee includes up to two (2) rounds of revisions per milestone aligned with the written specification. Deliverables are deemed accepted if no written defect list is provided within 7 business days. Out-of-scope features will be billed via written change order.',
      },
      {
        id: 'fr-c5',
        sectionRef: 'Clause 5',
        title: 'Standard 3-Year Confidentiality Obligation',
        category: 'Confidentiality',
        severity: 'favorable',
        verbatimQuote:
          'Contractor shall maintain strict confidentiality over Client business data and credentials for 3 years following project completion.',
        plainExplanation:
          'Reasonable, time-bounded NDA window protecting client credentials and business information.',
        financialOrLegalImpact:
          'Standard professional expectation with clear 3-year expiration.',
        suggestedCounterClause:
          'No change needed — consider adding permission to display non-confidential screenshots in your developer portfolio after launch.',
      },
    ],
    missingProtections: [
      {
        title: 'Deemed Acceptance Window',
        reason: 'Prevents stalled payments when a client stops replying after delivery.',
        recommendedText:
          'Deliverables are automatically deemed accepted 7 business days after submission unless Client provides a written list of material defects.',
      },
    ],
    rawTextPreview:
      'INDEPENDENT CONTRACTOR SOFTWARE DEVELOPMENT AGREEMENT Between: Apex Retail Studio ("Client")...',
    fullText: SAMPLE_CONTRACTS[1].text,
  },
  {
    id: 'seed-audit-rent-lease',
    documentTitle: '11-Month Residential Rental Agreement',
    documentType: 'rental_lease',
    userRole: 'tenant',
    jurisdiction: 'india_labor_contract',
    counterpartyName: 'Mr. Rajesh Verma (Landlord)',
    createdAt: '2026-12-10T12:20:00.000Z',
    sourceKind: 'sample',
    sourceFileName: 'Prestige_Flat402_Lease.pdf',
    wordCount: 196,
    riskScore: 84,
    verdictLevel: 'high_risk',
    verdictLabel: 'High Risk — Revise Before Signing',
    executiveSummary:
      'This residential lease places heavy financial penalties exclusively on the tenant, combining a one-sided 9-month lock-in forfeiture with automatic 1.5-month painting deductions, unverified landlord charges, and unannounced entry rights.',
    topTakeaways: [
      'Early exit during the 9-month lock-in forfeits your entire INR 1.5L deposit AND still charges remaining rent.',
      'An automatic 1.5-month deduction (INR 42,000) plus unreceipted repair charges can wipe out half your deposit.',
      'Landlord can enter without prior notice and shifts major structural plumbing/electrical costs onto the tenant.',
    ],
    keyObligations: [
      { label: 'Security Deposit', value: 'INR 1,50,000', note: '90-day refund window with automatic 1.5-month deduction' },
      { label: 'Lock-in Period', value: '9 Months', note: 'Applies only to tenant; landlord can terminate in 30 days' },
      { label: 'Late Rent Fine', value: 'INR 500 / day', note: 'Starts immediately after the 3rd of each month' },
      { label: 'Renewal Hike', value: '12% / year', note: 'Above typical 5%–8% residential escalation' },
    ],
    clauses: [
      {
        id: 'rn-c1',
        sectionRef: 'Clause 1',
        title: 'One-Sided 9-Month Lock-in & Full Deposit Forfeiture',
        category: 'Financial Penalty',
        severity: 'critical',
        verbatimQuote:
          'Should the Tenant vacate for any reason during the lock-in period, the Tenant shall forfeit the entire security deposit of INR 1,50,000 and remain liable for rent for the remaining lock-in months. The Landlord may terminate the agreement at any time with 30 days notice.',
        plainExplanation:
          'You face a double penalty (losing your ₹1.5L deposit plus paying remaining rent) while the landlord has zero lock-in obligation.',
        financialOrLegalImpact:
          'Potential loss of ₹1,50,000 to ₹3,00,000+ if you must relocate for a job.',
        suggestedCounterClause:
          'A mutual 6-month lock-in applies to both parties. After 6 months, either party may terminate with 30 days written notice with no deposit forfeiture.',
      },
      {
        id: 'rn-c2',
        sectionRef: 'Clause 2',
        title: '90-Day Refund Delay & Receipt-Free Deposit Deductions',
        category: 'Deposit & Deductions',
        severity: 'critical',
        verbatimQuote:
          'The Landlord shall refund the security deposit within 90 days after handover, after deducting 1.5 months of rent automatically for mandatory repainting and deep cleaning, plus any other wear-and-tear or repair charges determined solely by the Landlord without requiring receipts.',
        plainExplanation:
          'Forces an automatic ₹42,000 deduction plus arbitrary unverified deductions, while holding your deposit for 3 months after move-out.',
        financialOrLegalImpact:
          'Guaranteed ₹42,000 loss and high risk of losing most of the remaining deposit.',
        suggestedCounterClause:
          'Security deposit shall be refunded within 15 days of key handover. Deductions are limited to actual unpaid utility bills and documented damages beyond normal wear-and-tear supported by itemized vendor receipts (painting capped at actual cost up to 0.5 month rent only if walls are damaged).',
      },
      {
        id: 'rn-c3',
        sectionRef: 'Clause 4',
        title: 'Tenant Pays Major Structural Repairs & Unannounced Entry',
        category: 'Privacy & Maintenance',
        severity: 'critical',
        verbatimQuote:
          'Major structural, plumbing, and electrical repairs shall be borne by the Tenant regardless of building age. The Landlord reserves the right to enter and inspect the premises at any time without prior notice.',
        plainExplanation:
          'Makes you pay for old building pipe/wiring failures and strips away your basic right to privacy in your rented home.',
        financialOrLegalImpact:
          'Unexpected ₹15,000–₹60,000 repair bills and zero privacy protection.',
        suggestedCounterClause:
          'Minor day-to-day consumables (bulbs, tap washers) are borne by Tenant; all major structural, plumbing, seepage, and electrical wiring repairs remain Landlord responsibility. Landlord inspection requires at least 24 hours advance written notice.',
      },
      {
        id: 'rn-c4',
        sectionRef: 'Clause 3',
        title: 'Steep INR 500/Day Late Fee & 12% Escalation',
        category: 'Payment Terms',
        severity: 'warning',
        verbatimQuote:
          'Late rent after the 3rd of each month attracts a penalty of INR 500 per day. Upon renewal, rent increases by 12% automatically.',
        plainExplanation:
          'Gives almost no grace period for bank delays and locks in an above-market 12% annual rent jump.',
        financialOrLegalImpact:
          'High compounding fines for minor salary/UPI delays and faster rent inflation.',
        suggestedCounterClause:
          'Rent is due by the 7th of each month with a capped late fee of INR 100/day after a 5-day grace period. Renewal escalation is capped at 5%–7% by mutual consent.',
      },
    ],
    missingProtections: [
      {
        title: 'Move-In Fixtures & Condition Inventory',
        reason: 'Prevents disputes over pre-existing scratches, appliances, or wall marks at move-out.',
        recommendedText:
          'Both parties shall sign a joint move-in condition checklist and photo inventory on handover day, which serves as the sole baseline for move-out inspection.',
      },
    ],
    rawTextPreview:
      'RESIDENTIAL LEAVE AND LICENSE AGREEMENT (11 MONTHS) Premises: Flat 402, Prestige Residency, Bengaluru...',
    fullText: SAMPLE_CONTRACTS[2].text,
  },
];

export const SEEDED_AUDITS: AuditReport[] = RAW_SEEDED_AUDITS.map((audit, index) => {
  const sourceText = audit.fullText ?? '';
  const firewall = runSecurityFirewall(sourceText, true);
  const { verifiedClauses, groundingSummary } = verifyClauseCitations(
    firewall.sanitizedText,
    audit.clauses
  );
  const deterministicRisk = calculateRiskScore(
    verifiedClauses,
    audit.missingProtections.length
  );
  const jurisdiction = audit.jurisdiction ?? 'india_labor_contract';
  const jConfig = COMPLIANCE_JURISDICTIONS[jurisdiction];
  const stage2Ms = index === 0 ? 1840 : index === 1 ? 1620 : 1490;

  return {
    ...audit,
    jurisdiction,
    riskScore: deterministicRisk.score,
    verdictLevel: deterministicRisk.verdictLevel,
    verdictLabel: deterministicRisk.verdictLabel,
    clauses: verifiedClauses,
    securityReport: firewall.securityReport,
    groundingSummary,
    governanceLog: [],
    fullText: firewall.sanitizedText,
    pipelineTrace: [
      {
        stageNumber: 1,
        agentName: 'Security & PII Guard Agent',
        status: firewall.securityReport.promptInjectionDetected ? 'warning' : 'completed',
        durationMs: 4,
        summary: `Scanned agreement text; masked ${firewall.securityReport.totalPiiRedacted} PII item(s) with zero prompt-injection alerts.`,
        metrics: `${firewall.securityReport.totalPiiRedacted} PII · 0 Injection Alerts`,
      },
      {
        stageNumber: 2,
        agentName: 'Multimodal Risk Auditor Agent',
        status: 'completed',
        durationMs: stage2Ms,
        summary: `Extracted ${verifiedClauses.length} structured clause findings and ${audit.missingProtections.length} missing safeguards under ${jConfig.shortLabel}.`,
        metrics: `${verifiedClauses.length} Clauses · ${audit.missingProtections.length} Safeguard Gaps`,
      },
      {
        stageNumber: 3,
        agentName: 'Citation Grounding Verifier Agent',
        status: groundingSummary.unverifiedCount > 0 ? 'warning' : 'completed',
        durationMs: 3,
        summary: `Programmatically cross-checked ${groundingSummary.totalClauses} quotes against source text (${groundingSummary.exactCount} exact, ${groundingSummary.partialCount} partial, ${groundingSummary.unverifiedCount} unverified) and computed deterministic risk score ${deterministicRisk.score}/100.`,
        metrics: `${groundingSummary.faithfulnessScore}% Faithfulness · Score ${deterministicRisk.score}/100`,
      },
    ],
  };
});

