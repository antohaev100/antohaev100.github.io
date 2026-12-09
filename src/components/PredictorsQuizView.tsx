import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  X,
} from 'lucide-react';

export type QuizTopic = 'predictors' | 'predictions' | 'measurements' | 'non_predictions';

interface PredictorsQuizViewProps {
  initialTopic?: QuizTopic;
  onBackHome: () => void;
}

interface QuizQuestion {
  id: string;
  category: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  factSummary: string;
  explanation: string;
}

interface FactRow {
  rank: number;
  item: string;
  direction: '+' | '−';
  r: string;
  causalStatus: string;
  badgeTone: 'slate' | 'emerald' | 'blue' | 'amber' | 'violet';
  details: string;
}

const NON_PREDICTIONS_TABLE: FactRow[] = [
  {
    rank: 1,
    item: 'Conscientiousness (Self-discipline, reliability)',
    direction: '+',
    r: '−0.05 to +0.05',
    causalStatus: 'Performance & SES',
    badgeTone: 'emerald',
    details: 'Strongest non-cognitive predictor of job performance (r ≈ 0.25–0.30), university GPA, wealth accumulation, and longevity.',
  },
  {
    rank: 2,
    item: 'Emotional Stability (Low Neuroticism)',
    direction: '+',
    r: '+0.10 to +0.15',
    causalStatus: 'Happiness & Status',
    badgeTone: 'blue',
    details: 'Single strongest personality predictor of subjective well-being (r ≈ 0.40–0.50), marital stability, and composure under pressure.',
  },
  {
    rank: 3,
    item: 'Close Social Relationships (Family, friends, community)',
    direction: '+',
    r: '≈ 0.00',
    causalStatus: 'Happiness & Longevity',
    badgeTone: 'violet',
    details: 'Strongest external predictor of life satisfaction and physical health—on par with major medical lifestyle factors.',
  },
  {
    rank: 4,
    item: 'Extraversion & Assertiveness',
    direction: '+',
    r: '≈ 0.00',
    causalStatus: 'Status & Happiness',
    badgeTone: 'blue',
    details: 'Predicts leadership emergence (r ≈ 0.30), social status, professional networking, and positive daily mood (r ≈ 0.30–0.40).',
  },
  {
    rank: 5,
    item: 'Self-Control & Grit',
    direction: '+',
    r: '+0.10 to +0.20',
    causalStatus: 'SES & Achievement',
    badgeTone: 'emerald',
    details: 'Independently predicts higher savings, lower debt, academic completion, and career advancement beyond raw IQ.',
  },
  {
    rank: 6,
    item: 'Deliberate Practice & Domain Skill',
    direction: '+',
    r: '+0.10 to +0.20 (elite)',
    causalStatus: 'Elite Performance',
    badgeTone: 'emerald',
    details: 'While IQ speeds up early learning, peak mastery in music, sports, crafts, and specialized professions depends primarily on structured practice.',
  },
  {
    rank: 7,
    item: 'Agreeableness & Empathy',
    direction: '+',
    r: '≈ 0.00',
    causalStatus: 'Team & Relationship',
    badgeTone: 'violet',
    details: 'Drives interpersonal trust, strong alliances, and team cohesion (though high agreeableness can slightly reduce aggressive salary negotiation).',
  },
  {
    rank: 8,
    item: 'Internal Locus of Control & Optimism',
    direction: '+',
    r: '+0.10 to +0.15',
    causalStatus: 'Happiness & Initiative',
    badgeTone: 'blue',
    details: 'Predicts resilience after setbacks, entrepreneurial action, and higher life satisfaction.',
  },
  {
    rank: 9,
    item: 'Practical / Tacit Knowledge',
    direction: '+',
    r: '+0.10 to +0.20',
    causalStatus: 'Status & Leadership',
    badgeTone: 'amber',
    details: 'Knowing how to navigate office politics, read social cues, and manage people—distinct from abstract book smarts.',
  },
];

const MEASUREMENTS_TABLE: FactRow[] = [
  {
    rank: 1,
    item: 'Fluid Reasoning (Gf)',
    direction: '+',
    r: '0.85 – 0.95+ (Highest)',
    causalStatus: 'Stratum II (CHC)',
    badgeTone: 'emerald',
    details: 'Novel problem-solving, inductive/deductive logic, pattern recognition without prior knowledge (Matrix Reasoning, Figure Weights, Number Series).',
  },
  {
    rank: 2,
    item: 'Crystallized Intelligence (Gc)',
    direction: '+',
    r: '0.80 – 0.90',
    causalStatus: 'Stratum II (CHC)',
    badgeTone: 'emerald',
    details: 'Acquired knowledge, verbal comprehension, vocabulary depth, and conceptual reasoning (Vocabulary, Similarities, General Information).',
  },
  {
    rank: 3,
    item: 'Quantitative Reasoning (Gq)',
    direction: '+',
    r: '0.75 – 0.85',
    causalStatus: 'Stratum II (CHC)',
    badgeTone: 'blue',
    details: 'Mathematical logic, numerical relationships, and mental word-problem solving (Arithmetic, Applied Problems).',
  },
  {
    rank: 4,
    item: 'Visual-Spatial Processing (Gv)',
    direction: '+',
    r: '0.70 – 0.80',
    causalStatus: 'Stratum II (CHC)',
    badgeTone: 'blue',
    details: 'Mental rotation, spatial visualization, and assembling visual patterns (Block Design, Visual Puzzles).',
  },
  {
    rank: 5,
    item: 'Working Memory (Gwm)',
    direction: '+',
    r: '0.65 – 0.75',
    causalStatus: 'Stratum II (CHC)',
    badgeTone: 'violet',
    details: 'Holding, updating, and mentally manipulating information while resisting distraction (Digit Span Backward/Sequencing, Letter-Number Sequencing).',
  },
  {
    rank: 6,
    item: 'Long-Term Storage & Retrieval (Glr)',
    direction: '+',
    r: '0.55 – 0.70',
    causalStatus: 'Stratum II (CHC)',
    badgeTone: 'amber',
    details: 'Encoding new associations and fluently retrieving stored information from memory (Visual-Auditory Learning, Retrieval Fluency).',
  },
  {
    rank: 7,
    item: 'Processing Speed (Gs)',
    direction: '+',
    r: '0.45 – 0.60 (Lowest)',
    causalStatus: 'Stratum II (CHC)',
    badgeTone: 'slate',
    details: 'Rapid visual scanning, simple clerical accuracy, and motor speed under time pressure (Coding / Digit Symbol, Symbol Search).',
  },
];

const PREDICTOR_TABLE: FactRow[] = [
  {
    rank: 1,
    item: "Identical (Monozygotic) Twin's IQ",
    direction: '+',
    r: '+0.75 to +0.86',
    causalStatus: 'Non-Causal Marker',
    badgeTone: 'slate',
    details: 'Reflects 100% shared DNA and early environment; adult genetic heritability accounts for ~60–80% of IQ variance.',
  },
  {
    rank: 2,
    item: 'Prior Childhood IQ (Age 7–10+)',
    direction: '+',
    r: '+0.70 to +0.85',
    causalStatus: 'Non-Causal Marker',
    badgeTone: 'slate',
    details: 'General intelligence stabilizes in middle childhood, strongly predicting adult FSIQ.',
  },
  {
    rank: 3,
    item: 'Mid-Parent IQ (Both Parents)',
    direction: '+',
    r: '+0.50 to +0.70',
    causalStatus: 'Non-Causal Marker',
    badgeTone: 'slate',
    details: "Average of both biological parents' scores (single parent correlates at +0.40 to +0.50).",
  },
  {
    rank: 4,
    item: 'Years of Formal Schooling',
    direction: '+',
    r: '+0.50 to +0.60',
    causalStatus: 'Causal (Bidirectional)',
    badgeTone: 'blue',
    details: 'Bidirectional, with each additional year of education causally adding ~1 to 5 IQ points.',
  },
  {
    rank: 5,
    item: 'Severe Early Neglect & Institutionalization',
    direction: '−',
    r: '−0.35 to −0.50 (deprived cohorts)',
    causalStatus: 'Causal (Bidirectional)',
    badgeTone: 'blue',
    details: 'Prolonged lack of cognitive stimulation and attachment in infancy shrinks cortical volume.',
  },
  {
    rank: 6,
    item: 'Childhood Socioeconomic Status (SES)',
    direction: '+',
    r: '+0.35 to +0.45',
    causalStatus: 'Heavily Confounded',
    badgeTone: 'amber',
    details: 'Captures parental education, resources, cognitive stimulation, and shared family genetics.',
  },
  {
    rank: 7,
    item: 'Prenatal Teratogens (Alcohol & Infections)',
    direction: '−',
    r: '−0.25 to −0.45',
    causalStatus: 'Proven Causal',
    badgeTone: 'emerald',
    details: 'Fetal alcohol exposure, maternal substance use, and congenital infections disrupt fetal neurogenesis.',
  },
  {
    rank: 8,
    item: 'Brain Volume, Gray Matter & Cortical Thickness',
    direction: '+',
    r: '+0.25 to +0.40',
    causalStatus: 'Proven Causal',
    badgeTone: 'emerald',
    details: 'Total brain volume, parieto-frontal gray matter, and white-matter tract efficiency.',
  },
  {
    rank: 9,
    item: 'Moderate-to-Severe Traumatic Brain Injury',
    direction: '−',
    r: '−0.20 to −0.40 (clinical cohorts)',
    causalStatus: 'Proven Causal',
    badgeTone: 'emerald',
    details: 'Direct structural damage to frontal lobes and long-range white-matter pathways.',
  },
  {
    rank: 10,
    item: 'Heavy Metals & Air Pollution',
    direction: '−',
    r: '−0.20 to −0.35',
    causalStatus: 'Proven Causal',
    badgeTone: 'emerald',
    details: 'Childhood lead, mercury, arsenic, and chronic fine-particulate air pollution cause lasting neurotoxicity.',
  },
  {
    rank: 11,
    item: 'Early Micronutrient & Caloric Deficits',
    direction: '−',
    r: '−0.20 to −0.35',
    causalStatus: 'Proven Causal',
    badgeTone: 'emerald',
    details: 'Severe iodine deficiency, iron-deficiency anemia, and chronic early-childhood stunting.',
  },
  {
    rank: 12,
    item: 'DNA Polygenic Scores',
    direction: '+',
    r: '+0.26 to +0.32',
    causalStatus: 'Proven Causal',
    badgeTone: 'emerald',
    details: 'Directly measured genetic variants currently explain ~7–10% of variance in g.',
  },
  {
    rank: 13,
    item: 'Extreme Prematurity & Birth Hypoxia',
    direction: '−',
    r: '−0.20 to −0.30',
    causalStatus: 'Proven Causal',
    badgeTone: 'emerald',
    details: 'Very low birth weight (< 1,500 g) and perinatal oxygen deprivation impair early brain maturation.',
  },
  {
    rank: 14,
    item: 'Chronic Childhood Infectious Disease',
    direction: '−',
    r: '−0.20 to −0.30',
    causalStatus: 'Proven Causal',
    badgeTone: 'emerald',
    details: 'Meningitis, cerebral malaria, and heavy parasite burdens divert metabolic energy from brain growth.',
  },
  {
    rank: 15,
    item: 'Chronic Toxic Stress & Abuse',
    direction: '−',
    r: '−0.15 to −0.25',
    causalStatus: 'Causal (Bidirectional)',
    badgeTone: 'blue',
    details: 'Sustained early cortisol elevation impairs hippocampal and prefrontal cortex development.',
  },
  {
    rank: 16,
    item: 'Openness to Experience',
    direction: '+',
    r: '+0.20',
    causalStatus: 'Heavily Confounded',
    badgeTone: 'amber',
    details: 'The strongest Big Five personality trait correlate of general intelligence.',
  },
];

const PREDICTION_TABLE: FactRow[] = [
  {
    rank: 1,
    item: 'Standardized Academic Tests (SAT, ACT, GRE)',
    direction: '+',
    r: '+0.70 to +0.85',
    causalStatus: 'Strong Causal',
    badgeTone: 'emerald',
    details: 'General achievement batteries correlate so strongly with g that they largely measure the same underlying ability.',
  },
  {
    rank: 2,
    item: 'Complex Job Performance & Training Success',
    direction: '+',
    r: '+0.50 to +0.70',
    causalStatus: 'Strong Causal',
    badgeTone: 'emerald',
    details: 'Single strongest psychometric predictor of workplace performance (+0.58 for high-complexity roles vs. +0.23 for simple routines).',
  },
  {
    rank: 3,
    item: 'School Grades (GPA)',
    direction: '+',
    r: '+0.50 to +0.60',
    causalStatus: 'Strong Causal',
    badgeTone: 'emerald',
    details: 'Strongest in elementary/high school; drops slightly in university (+0.35 to +0.45) due to range restriction and conscientiousness.',
  },
  {
    rank: 4,
    item: 'Educational Attainment (Years & Degree Level)',
    direction: '+',
    r: '+0.50 to +0.60',
    causalStatus: 'Strong Causal',
    badgeTone: 'emerald',
    details: 'Higher childhood IQ strongly predicts completing secondary school, university, and postgraduate degrees.',
  },
  {
    rank: 5,
    item: 'School Dropout & Functional Illiteracy',
    direction: '−',
    r: '−0.40 to −0.55',
    causalStatus: 'Strong Causal',
    badgeTone: 'emerald',
    details: 'Lower g sharply increases the risk of failing basic schooling or struggling with everyday written/numeric tasks.',
  },
  {
    rank: 6,
    item: 'Occupational Status & Job Prestige',
    direction: '+',
    r: '+0.40 to +0.55',
    causalStatus: 'Strong Causal',
    badgeTone: 'emerald',
    details: 'Higher IQ strongly predicts sorting into professional, technical, and leadership occupations.',
  },
  {
    rank: 7,
    item: 'Health Literacy & Preventative Care',
    direction: '+',
    r: '+0.30 to +0.45',
    causalStatus: 'Moderate / Indirect',
    badgeTone: 'blue',
    details: 'Better adherence to complex medical regimens, understanding health risks, and navigating healthcare systems.',
  },
  {
    rank: 8,
    item: 'Dogmatism, Prejudice & Authoritarianism',
    direction: '−',
    r: '−0.25 to −0.35',
    causalStatus: 'Heavily Confounded',
    badgeTone: 'amber',
    details: 'Higher g predicts cognitive flexibility and lower rigid/prejudiced views, though mostly driven by years of schooling.',
  },
  {
    rank: 9,
    item: 'Income & Wealth Accumulation',
    direction: '+',
    r: '+0.20 to +0.35',
    causalStatus: 'Strong Causal',
    badgeTone: 'emerald',
    details: 'Moderate in early adulthood, strengthening with age; family wealth accounts for ~30–40% of raw correlation.',
  },
  {
    rank: 10,
    item: 'Chronic Unemployment & Welfare Reliance',
    direction: '−',
    r: '−0.20 to −0.35',
    causalStatus: 'Strong Causal',
    badgeTone: 'emerald',
    details: 'Lower IQ increases vulnerability to long-term unemployment and economic instability, particularly during recessions.',
  },
  {
    rank: 11,
    item: 'Criminal Offending & Incarceration',
    direction: '−',
    r: '−0.20 to −0.30',
    causalStatus: 'Heavily Confounded',
    badgeTone: 'amber',
    details: 'Offenders average ~8–10 IQ points lower (chronic/violent > white-collar); sibling controls cut the link roughly in half.',
  },
  {
    rank: 12,
    item: 'Teenage & Unplanned Parenthood',
    direction: '−',
    r: '−0.20 to −0.30',
    causalStatus: 'Heavily Confounded',
    badgeTone: 'amber',
    details: 'Lower adolescent IQ predicts earlier childbearing, though neighborhood, parenting, and impulsivity cut the sibling link in half.',
  },
  {
    rank: 13,
    item: 'Political Knowledge & Civic Engagement',
    direction: '+',
    r: '+0.20 to +0.30',
    causalStatus: 'Heavily Confounded',
    badgeTone: 'amber',
    details: 'Higher IQ predicts institutional knowledge and voter turnout, largely mediated by formal schooling.',
  },
  {
    rank: 14,
    item: 'All-Cause Mortality & Early Death',
    direction: '−',
    r: '−0.20 to −0.25',
    causalStatus: 'Moderate / Indirect',
    badgeTone: 'blue',
    details: 'Each +15 IQ points (+1 SD) in youth corresponds to ~20–24% lower mortality risk at any given age.',
  },
  {
    rank: 15,
    item: 'Psychiatric Vulnerability & Dementia Onset',
    direction: '−',
    r: '−0.15 to −0.25',
    causalStatus: 'Reverse / Buffer',
    badgeTone: 'violet',
    details: 'Cognitive reserve delays clinical dementia symptoms; lower youth IQ can be an early prodrome of neurodevelopmental illness.',
  },
  {
    rank: 16,
    item: 'Accidental Injury & Unintentional Death',
    direction: '−',
    r: '−0.15 to −0.25',
    causalStatus: 'Moderate / Indirect',
    badgeTone: 'blue',
    details: 'Lower IQ predicts higher rates of fatal traffic accidents, workplace injuries, drownings, and poisonings.',
  },
  {
    rank: 17,
    item: 'Heavy Smoking & Substance Dependence',
    direction: '−',
    r: '−0.15 to −0.25',
    causalStatus: 'Moderate / Indirect',
    badgeTone: 'blue',
    details: 'Predicts persistent smoking and severe dependence (while mild alcohol/cannabis experimentation shows near-zero or slightly positive links).',
  },
  {
    rank: 18,
    item: 'Divorce & Marital Instability',
    direction: '−',
    r: '−0.10 to −0.15',
    causalStatus: 'Heavily Confounded',
    badgeTone: 'amber',
    details: 'Weak negative correlation; marital stability is driven far more by emotional stability and conscientiousness than by g.',
  },
];

const PREDICTORS_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1-strongest',
    category: 'Correlation Strength',
    prompt:
      'Excluding other cognitive subskills, which factor has the single strongest statistical correlation (r) with an adult’s General Intelligence (g / Full-Scale IQ)?',
    options: [
      'Childhood Socioeconomic Status (SES)',
      "Identical (Monozygotic) Twin's IQ",
      'Brain Volume & Cortical Thickness',
      'Years of Formal Schooling',
    ],
    correctIndex: 1,
    factSummary: 'Rank #1 · r = +0.75 to +0.86',
    explanation:
      "An identical (monozygotic) twin's IQ correlates at r = +0.75 to +0.86 because identical twins share 100% of their DNA and early environment (adult genetic heritability accounts for ~60–80% of IQ variance). However, it is a non-causal marker rather than a cause.",
  },
  {
    id: 'q2-childhood-stability',
    category: 'Developmental Stability',
    prompt:
      'Around what age does general intelligence stabilize strongly enough to correlate at r = +0.70 to +0.85 with adult Full-Scale IQ?',
    options: [
      'Infancy (6–12 months)',
      'Toddlers (Age 2–3)',
      'Middle childhood (Age 7–10+)',
      'Late adolescence (Age 18–20)',
    ],
    correctIndex: 2,
    factSummary: 'Rank #2 · r = +0.70 to +0.85',
    explanation:
      'Prior childhood IQ at age 7–10+ is the #2 overall predictor (r = +0.70 to +0.85). Like twin IQ and parental IQ, it is a non-causal marker—a repeated measurement of the same underlying genetic and developmental traits.',
  },
  {
    id: 'q3-schooling',
    category: 'Causality & Education',
    prompt:
      'Compulsory-schooling law changes prove that formal education has a true causal effect on IQ. Roughly how much does each additional year of schooling add?',
    options: [
      '~0.1 to 0.3 IQ points per year',
      '~1 to 5 IQ points per year',
      '~10 to 15 IQ points per year',
      '0 points — the r = +0.50 to +0.60 link is purely genetic selection',
    ],
    correctIndex: 1,
    factSummary: 'Rank #4 · r = +0.50 to +0.60 · Causal (Bidirectional)',
    explanation:
      'Years of formal schooling correlates at r = +0.50 to +0.60 and is proven causal: each additional year adds ~1 to 5 IQ points. Still, observational correlations are inflated by selection because higher-IQ individuals also pursue more schooling.',
  },
  {
    id: 'q4-midparent',
    category: 'Genetic / Familial',
    prompt:
      "How does Mid-Parent IQ (average of both biological parents) compare to a single parent's IQ in predicting offspring IQ?",
    options: [
      'Mid-parent is weaker (+0.20 to +0.30) than a single parent (+0.40 to +0.50)',
      'Both are identical at +0.35',
      'Mid-parent is stronger (+0.50 to +0.70) than a single parent (+0.40 to +0.50)',
      'Mid-parent predicts IQ only for children under age 5',
    ],
    correctIndex: 2,
    factSummary: 'Rank #3 · r = +0.50 to +0.70',
    explanation:
      "Mid-Parent IQ (#3, r = +0.50 to +0.70) averages both biological parents' scores, capturing more genetic signal than a single parent (+0.40 to +0.50). Like twin IQ, it is a non-causal statistical proxy.",
  },
  {
    id: 'q5-ses',
    category: 'Causality vs. Confounding',
    prompt:
      'Childhood Socioeconomic Status (SES) correlates with IQ at r = +0.35 to +0.45 (#6). Why is normal-range SES classified as "heavily confounded"?',
    options: [
      'SES only measures neighborhood air pollution',
      'Higher-IQ parents tend to earn more and pass on shared family genetics; adoption studies show a much smaller direct causal effect',
      'SES has a negative causal effect in twin studies',
      'SES correlates at +0.85, which is too high to be environmental',
    ],
    correctIndex: 1,
    factSummary: 'Rank #6 · r = +0.35 to +0.45 · Heavily Confounded',
    explanation:
      'Childhood SES captures parental education, resources, cognitive stimulation, AND shared family genetics. Adoption studies reveal that within normal ranges, SES has a much smaller direct causal effect than its raw correlation suggests.',
  },
  {
    id: 'q6-neglect',
    category: 'Psychosocial Deprivation',
    prompt:
      'Which negative predictor shows a correlation of r = −0.35 to −0.50 in affected cohorts and is proven causal by foster-care randomized trials?',
    options: [
      'Openness to Experience',
      'Severe early neglect & institutionalization',
      'Moderate-to-severe traumatic brain injury',
      'Chronic childhood infectious disease',
    ],
    correctIndex: 1,
    factSummary: 'Rank #5 · r = −0.35 to −0.50 (deprived cohorts)',
    explanation:
      'Prolonged lack of cognitive stimulation and attachment in infancy shrinks cortical volume (r = −0.35 to −0.50 in deprived cohorts). Foster-care intervention trials prove this causal effect—though rare clinical exposures show larger correlations within affected cohorts than in the general population.',
  },
  {
    id: 'q7-polygenic',
    category: 'Molecular Genetics',
    prompt:
      'Adult twin heritability accounts for ~60–80% of IQ variance. Roughly how much variance in g do directly measured DNA Polygenic Scores (#12, r = +0.26 to +0.32) currently explain?',
    options: ['~1–2%', '~7–10%', '~40–50%', '~75–85%'],
    correctIndex: 1,
    factSummary: 'Rank #12 · r = +0.26 to +0.32 · Proven Causal',
    explanation:
      'Directly measured genetic variants (DNA polygenic scores) correlate at r = +0.26 to +0.32 and currently explain ~7–10% of variance in g—confirming causal genetic influence even though current SNP arrays do not yet capture all of the 60–80% twin heritability.',
  },
  {
    id: 'q8-brain-volume',
    category: 'Neurobiology',
    prompt:
      'What is the approximate correlation between structural brain metrics (total brain volume, parieto-frontal gray matter, cortical thickness) and g?',
    options: [
      'r = +0.05 to +0.10',
      'r = +0.25 to +0.40',
      'r = +0.65 to +0.75',
      'r = −0.20 to −0.35',
    ],
    correctIndex: 1,
    factSummary: 'Rank #8 · r = +0.25 to +0.40 · Proven Causal Substrate',
    explanation:
      'Total brain volume, parieto-frontal gray matter, and white-matter tract efficiency correlate with g at r = +0.25 to +0.40 (#8). Brain structure is the physical substrate of g, though it is also shaped by experience.',
  },
  {
    id: 'q9-environmental-toxins',
    category: 'Biological & Environmental Insults',
    prompt:
      'Which pair of proven-causal biological/environmental insults both correlate with g at r = −0.20 to −0.35?',
    options: [
      'Heavy metals/air pollution (#10) and early micronutrient/caloric deficits (#11)',
      'Childhood SES (#6) and Openness to Experience (#16)',
      'Years of formal schooling (#4) and brain volume (#8)',
      'Mid-parent IQ (#3) and DNA polygenic scores (#12)',
    ],
    correctIndex: 0,
    factSummary: 'Ranks #10 & #11 · r = −0.20 to −0.35 · Proven Causal',
    explanation:
      'Both Heavy Metals & Air Pollution (lead, mercury, arsenic, PM2.5) and Early Micronutrient & Caloric Deficits (iodine deficiency, iron-deficiency anemia, stunting) correlate at r = −0.20 to −0.35 and are confirmed causal via natural experiments (lead phase-outs) and randomized supplementation trials.',
  },
  {
    id: 'q10-big-five',
    category: 'Personality',
    prompt:
      'Which Big Five personality trait is the strongest personality correlate of General Intelligence (r = +0.20), and why?',
    options: [
      'Conscientiousness — because organized study habits directly raise g',
      'Extraversion — because social interaction builds verbal intelligence',
      'Openness to Experience — bidirectional, as higher IQ makes intellectual curiosity more rewarding',
      'Agreeableness — because cooperative children learn faster in school',
    ],
    correctIndex: 2,
    factSummary: 'Rank #16 · r = +0.20 · Bidirectional Correlate',
    explanation:
      'Openness to Experience (#16, r = +0.20) is the strongest Big Five personality correlate of g. The relationship is bidirectional and confounded: higher IQ makes abstract exploration and intellectual curiosity more rewarding.',
  },
  {
    id: 'q11-prenatal-perinatal',
    category: 'Prenatal & Perinatal Factors',
    prompt:
      'Which prenatal/perinatal factor has the stronger negative correlation range with g: Prenatal Teratogens (#7) or Extreme Prematurity & Birth Hypoxia (#13)?',
    options: [
      'Extreme Prematurity & Birth Hypoxia (−0.45 to −0.60) is stronger',
      'Prenatal Teratogens (−0.25 to −0.45) is stronger than Extreme Prematurity & Birth Hypoxia (−0.20 to −0.30)',
      'Both are identical at −0.10',
      'Neither has any causal evidence',
    ],
    correctIndex: 1,
    factSummary: 'Rank #7 (r = −0.25 to −0.45) vs. Rank #13 (r = −0.20 to −0.30)',
    explanation:
      'Prenatal Teratogens (fetal alcohol exposure, maternal substance use, congenital infections disrupting fetal neurogenesis) correlate at r = −0.25 to −0.45, while Extreme Prematurity (< 1,500 g) & Birth Hypoxia correlate at r = −0.20 to −0.30. Both are proven causal biological insults.',
  },
  {
    id: 'q12-causal-classification',
    category: 'Causal Inference',
    prompt:
      'Which group of predictors consists strictly of NON-CAUSAL statistical markers (proxies) rather than causal drivers of adult IQ?',
    options: [
      'Prenatal teratogens, lead exposure, and iodine deficiency',
      'Years of formal schooling and severe early neglect',
      "Identical twin's IQ, prior childhood IQ, and mid-parent IQ",
      'Traumatic brain injury, chronic infections, and birth hypoxia',
    ],
    correctIndex: 2,
    factSummary: 'Ranks #1, #2, and #3 · Non-Causal Markers',
    explanation:
      "Your identical twin's score, your own childhood score, and your parents' scores do not cause your adult IQ—they are repeated measurements of the same underlying genetic and developmental traits. By contrast, biological insults, severe deprivation, genetics, and schooling have direct causal proof.",
  },
];

const NON_PREDICTIONS_QUESTIONS: QuizQuestion[] = [
  {
    id: 'np1-conscientiousness',
    category: 'Workplace & Academic Performance',
    prompt:
      'Which Big Five trait has virtually ZERO correlation with IQ (r = −0.05 to +0.05), yet is the strongest non-cognitive predictor of job performance (r ≈ 0.25–0.30), university GPA, wealth, and longevity?',
    options: [
      'Openness to Experience',
      'Conscientiousness (self-discipline, reliability, organization)',
      'Extraversion',
      'Agreeableness',
    ],
    correctIndex: 1,
    factSummary: 'Conscientiousness · r with IQ = −0.05 to +0.05',
    explanation:
      'Conscientiousness is essentially uncorrelated with IQ (−0.05 to +0.05), yet independently predicts job performance (r ≈ 0.25–0.30), university GPA, wealth accumulation, and longevity.',
  },
  {
    id: 'np2-emotional-stability',
    category: 'Happiness & Well-Being',
    prompt:
      'Which trait correlates only weakly with IQ (+0.10 to +0.15), yet is the single strongest personality predictor of subjective well-being / happiness (r ≈ 0.40–0.50) and marital stability?',
    options: [
      'Emotional Stability (low neuroticism / stress resilience)',
      'Fluid Reasoning',
      'Deliberate Practice',
      'Processing Speed',
    ],
    correctIndex: 0,
    factSummary: 'Emotional Stability · Predicts Well-Being at r ≈ 0.40–0.50',
    explanation:
      'Emotional Stability (low neuroticism) correlates with IQ at just +0.10 to +0.15, yet is the strongest personality predictor of life satisfaction (r ≈ 0.40–0.50), composure under pressure, and marital stability.',
  },
  {
    id: 'np3-relationships',
    category: 'Social Connection & Health',
    prompt:
      'Close Social Relationships (family, friendships, community) correlate with IQ at r ≈ 0.00. What do they predict?',
    options: [
      'Only childhood reading scores',
      'They are the strongest external predictor of life satisfaction and physical health—on par with major medical lifestyle factors',
      'They have no effect on physical health or longevity',
      'They negatively predict career success',
    ],
    correctIndex: 1,
    factSummary: 'Social Relationships · r with IQ ≈ 0.00',
    explanation:
      'Close social relationships are completely independent of IQ (r ≈ 0.00), yet serve as the strongest external predictor of happiness and physical health—on par with major medical lifestyle factors.',
  },
  {
    id: 'np4-extraversion',
    category: 'Leadership & Status',
    prompt:
      'How does Extraversion & Assertiveness relate to IQ (r ≈ 0.00), and what outcomes does it strongly drive?',
    options: [
      'It correlates at +0.60 with IQ and drives only math scores',
      'It is uncorrelated with IQ (r ≈ 0.00), yet predicts leadership emergence (r ≈ 0.30), social status, and positive daily mood (r ≈ 0.30–0.40)',
      'It negatively predicts leadership emergence',
      'It only affects introverted hobbies',
    ],
    correctIndex: 1,
    factSummary: 'Extraversion · Leadership r ≈ 0.30, Daily Mood r ≈ 0.30–0.40',
    explanation:
      'Extraversion & Assertiveness show ~0.00 correlation with IQ, yet strongly predict leadership emergence (r ≈ 0.30), social status, networking, and positive daily mood (r ≈ 0.30–0.40).',
  },
  {
    id: 'np5-deliberate-practice',
    category: 'Elite Mastery',
    prompt:
      'At elite levels in music, sports, crafts, and specialized professions, how does IQ relate to Deliberate Practice & Domain Skill?',
    options: [
      'IQ alone determines elite mastery without practice',
      'IQ speeds up early learning, but at elite levels correlates only +0.10 to +0.20 with deliberate practice, which primarily drives peak mastery',
      'Practice only matters for people with IQ below 90',
      'Deliberate practice correlates negatively (−0.50) with IQ',
    ],
    correctIndex: 1,
    factSummary: 'Deliberate Practice · r with IQ = +0.10 to +0.20 at elite levels',
    explanation:
      'While IQ accelerates early skill acquisition, peak mastery in specialized domains depends primarily on structured, sustained deliberate practice—which correlates only weakly (+0.10 to +0.20) with IQ at elite levels.',
  },
  {
    id: 'np6-agreeableness',
    category: 'Teamwork & Negotiation',
    prompt:
      'Agreeableness & Empathy have ~0.00 correlation with IQ. What is their main workplace trade-off?',
    options: [
      'They reduce team cohesion and trust',
      'They drive interpersonal trust, strong alliances, and team cohesion—though high agreeableness can slightly reduce aggressive salary negotiation',
      'They raise standardized test scores by 20 points',
      'They correlate at +0.75 with Fluid Reasoning',
    ],
    correctIndex: 1,
    factSummary: 'Agreeableness · r with IQ ≈ 0.00',
    explanation:
      'Agreeableness & Empathy are independent of IQ (r ≈ 0.00) and power trust, alliances, and team cohesion, though very high agreeableness can slightly dampen aggressive salary negotiation.',
  },
  {
    id: 'np7-self-control-grit',
    category: 'Financial & Academic Persistence',
    prompt:
      'Self-Control & Grit correlate modestly with IQ (+0.10 to +0.20). What do they independently predict beyond raw IQ?',
    options: [
      'Higher savings, lower debt, academic completion, and career advancement',
      'Only processing speed on coding tasks',
      'Nothing once IQ is controlled for',
      'Higher rates of unplanned risk-taking',
    ],
    correctIndex: 0,
    factSummary: 'Self-Control & Grit · r with IQ = +0.10 to +0.20',
    explanation:
      'Impulse regulation and long-term persistence independently predict higher savings, lower debt, completing degrees, and advancing in a career over and above raw IQ.',
  },
  {
    id: 'np8-tacit-knowledge',
    category: 'Social & Workplace Savvy',
    prompt:
      'What distinguishes Practical / Tacit Knowledge (r = +0.10 to +0.20 with IQ) from abstract book smarts?',
    options: [
      'Memorizing SAT vocabulary lists',
      'Knowing how to navigate office politics, read social cues, and manage people—driving status and leadership',
      'Solving 3×3 matrix puzzles faster',
      'It is identical to Working Memory (Gwm)',
    ],
    correctIndex: 1,
    factSummary: 'Practical / Tacit Knowledge · r with IQ = +0.10 to +0.20',
    explanation:
      'Practical / tacit knowledge—navigating workplace dynamics, reading social cues, and managing people—correlates only weakly with abstract IQ (+0.10 to +0.20) yet strongly supports status and leadership.',
  },
  {
    id: 'np9-key-takeaway',
    category: 'Big Picture Synthesis',
    prompt:
      'Which statement best summarizes the relationship between IQ, personality, and social relationships?',
    options: [
      'IQ alone determines happiness, social status, and marital stability',
      'IQ sets your cognitive ceiling, while personality (Conscientiousness, Emotional Stability, Extraversion) and relationships set your trajectory for happiness, status, and SES',
      'Personality traits correlate at +0.80 with IQ',
      'Non-cognitive traits only matter if IQ is above 130',
    ],
    correctIndex: 1,
    factSummary: 'Cognitive Ceiling vs. Life Trajectory',
    explanation:
      'Combining high IQ with high Conscientiousness multiplies career and SES outcomes, while Emotional Stability, Extraversion, and Close Social Relationships—not IQ—are the primary engines of human happiness and social status.',
  },
];

const MEASUREMENTS_QUESTIONS: QuizQuestion[] = [
  {
    id: 'm1-clinical-correlation',
    category: 'Clinical Batteries',
    prompt:
      'How strongly do composite scores from multi-subtest, individually administered clinical IQ batteries (e.g., WAIS, SB5, WJ IV) correlate with true general intelligence (g)?',
    options: ['r ≈ 0.45–0.60', 'r ≈ 0.65–0.75', 'r ≈ 0.90–0.95', 'r ≈ 0.99–1.00'],
    correctIndex: 2,
    factSummary: 'Multi-Subtest Clinical Batteries · r ≈ 0.90–0.95',
    explanation:
      'Psychometrics measures g most accurately using multi-subtest, individually administered clinical batteries, where composite Full-Scale IQ scores correlate with true g at r ≈ 0.90–0.95.',
  },
  {
    id: 'm2-ravens',
    category: 'Non-Verbal Testing',
    prompt:
      "Which test is the best single-format, non-verbal measure of g—minimizing language and cultural bias while correlating with g at r ≈ 0.75–0.85?",
    options: [
      'Digit Symbol Coding',
      "Raven's Progressive Matrices (APM / SPM)",
      'Vocabulary & General Information',
      'Retrieval Fluency',
    ],
    correctIndex: 1,
    factSummary: "Raven's Progressive Matrices · r ≈ 0.75–0.85",
    explanation:
      "Raven's Progressive Matrices (APM / SPM) uses only abstract visual patterns, making it the premier single-format, non-verbal test with minimal language/cultural bias and a strong g correlation (r ≈ 0.75–0.85).",
  },
  {
    id: 'm3-batteries',
    category: 'Major Clinical Scales',
    prompt:
      'Which clinical battery is built directly around modern factor-analytic theory and offers the broadest coverage of narrow and broad cognitive abilities?',
    options: [
      'Woodcock-Johnson Tests of Cognitive Abilities (WJ IV)',
      "Raven's Standard Progressive Matrices (SPM)",
      'Symbol Search',
      'Single-Trial Choice Reaction Time',
    ],
    correctIndex: 0,
    factSummary: 'WJ IV · Broadest Factor-Analytic Coverage',
    explanation:
      'While Wechsler Scales (WAIS-IV / WAIS-5, WISC-V) are the clinical gold standard worldwide and Stanford-Binet (SB5) excels at extreme high and low ranges, the Woodcock-Johnson (WJ IV) is built directly around modern CHC factor-analytic theory with the broadest narrow/broad coverage.',
  },
  {
    id: 'm4-highest-g',
    category: 'CHC g-Loading',
    prompt:
      'In the Cattell–Horn–Carroll (CHC) model, which broad cognitive subcategory has the HIGHEST correlation with g (g-loading = 0.85–0.95+)?',
    options: [
      'Processing Speed (Gs)',
      'Working Memory (Gwm)',
      'Fluid Reasoning (Gf)',
      'Visual-Spatial Processing (Gv)',
    ],
    correctIndex: 2,
    factSummary: 'Fluid Reasoning (Gf) · g-loading = 0.85–0.95+',
    explanation:
      'Fluid Reasoning (Gf)—novel problem-solving and inductive/deductive logic without prior knowledge (Matrix Reasoning, Figure Weights, Number Series)—has the highest g-loading at 0.85–0.95+.',
  },
  {
    id: 'm5-gc-loading',
    category: 'CHC g-Loading',
    prompt:
      'What is the approximate g-loading of Crystallized Intelligence (Gc — Vocabulary, Similarities, General Information)?',
    options: ['0.30 – 0.45', '0.55 – 0.65', '0.80 – 0.90', '0.98 – 1.00'],
    correctIndex: 2,
    factSummary: 'Crystallized Intelligence (Gc) · g-loading = 0.80–0.90',
    explanation:
      'Crystallized Intelligence (Gc)—acquired knowledge, verbal comprehension, vocabulary depth, and conceptual reasoning—correlates with g at 0.80–0.90, second only to Fluid Reasoning.',
  },
  {
    id: 'm6-gq-gv-gwm',
    category: 'CHC Hierarchy',
    prompt:
      'Which ordering correctly ranks these three CHC subcategories from HIGHEST to LOWEST g-loading?',
    options: [
      'Working Memory (Gwm) > Visual-Spatial (Gv) > Quantitative (Gq)',
      'Quantitative Reasoning (Gq: 0.75–0.85) > Visual-Spatial (Gv: 0.70–0.80) > Working Memory (Gwm: 0.65–0.75)',
      'Visual-Spatial (Gv) > Working Memory (Gwm) > Quantitative (Gq)',
      'All three have identical g-loadings of 0.50',
    ],
    correctIndex: 1,
    factSummary: 'Gq (0.75–0.85) > Gv (0.70–0.80) > Gwm (0.65–0.75)',
    explanation:
      'Quantitative Reasoning (Gq, 0.75–0.85) sits just below Gc, followed by Visual-Spatial Processing (Gv, 0.70–0.80) and Working Memory (Gwm, 0.65–0.75).',
  },
  {
    id: 'm7-lowest-g',
    category: 'CHC g-Loading',
    prompt:
      'Which CHC broad subcategory has the LOWEST g-loading (0.45 – 0.60)?',
    options: [
      'Long-Term Storage & Retrieval (Glr)',
      'Working Memory (Gwm)',
      'Processing Speed (Gs)',
      'Quantitative Reasoning (Gq)',
    ],
    correctIndex: 2,
    factSummary: 'Processing Speed (Gs) · g-loading = 0.45–0.60 (Lowest)',
    explanation:
      'Processing Speed (Gs)—rapid visual scanning and simple clerical/motor speed under time pressure (Coding, Symbol Search)—has the lowest g-loading at 0.45–0.60.',
  },
  {
    id: 'm8-glr',
    category: 'Memory Systems',
    prompt:
      'How does Long-Term Storage & Retrieval (Glr — Visual-Auditory Learning, Retrieval Fluency) compare to Working Memory (Gwm) in g-loading?',
    options: [
      'Glr (0.55–0.70) is somewhat lower than Gwm (0.65–0.75)',
      'Glr (0.90–0.95) is higher than Fluid Reasoning',
      'Glr has zero correlation with g',
      'Glr and Gc are identical in g-loading (0.85)',
    ],
    correctIndex: 0,
    factSummary: 'Glr (0.55–0.70) vs. Gwm (0.65–0.75)',
    explanation:
      'Long-Term Storage & Retrieval (Glr) has a moderate g-loading of 0.55–0.70, sitting between Working Memory (0.65–0.75) and Processing Speed (0.45–0.60).',
  },
  {
    id: 'm9-adhd-dissociation',
    category: 'Clinical Interpretation',
    prompt:
      'Why can conditions like ADHD or depression lower a person’s Processing Speed (Gs) score while leaving their Fluid (Gf) and Verbal (Gc) reasoning intact?',
    options: [
      'Processing Speed has the highest g-loading, so it breaks first',
      'Processing Speed has the lowest g-loading (0.45–0.60) and depends heavily on clerical/motor speed and sustained attention rather than complex rule inference',
      'Fluid Reasoning only measures motor speed',
      'ADHD raises Processing Speed above 140',
    ],
    correctIndex: 1,
    factSummary: 'Speed Is Distinct from Complex Reasoning',
    explanation:
      'Because Processing Speed (Gs) has the lowest correlation with g (0.45–0.60), attention, fatigue, or motor slowing in ADHD or depression can selectively depress Gs while leaving Gf and Gc intact.',
  },
  {
    id: 'm10-sb5-strength',
    category: 'Clinical Batteries',
    prompt:
      'Which premier clinical battery is noted for covering five cognitive factors across both verbal and non-verbal domains and being especially strong at extreme high and low IQ ranges?',
    options: [
      'Stanford-Binet Intelligence Scales (SB5)',
      'Symbol Search',
      'Visual-Auditory Learning',
      'Digit Span Forward Only',
    ],
    correctIndex: 0,
    factSummary: 'Stanford-Binet (SB5) · Strong at Extreme Ranges',
    explanation:
      'The Stanford-Binet Intelligence Scales (SB5) cover five cognitive factors across verbal and non-verbal domains and are especially strong at discriminating extreme high and low ability ranges.',
  },
];

const PREDICTIONS_QUESTIONS: QuizQuestion[] = [
  {
    id: 'p1-strongest-outcome',
    category: 'Education',
    prompt:
      'Which real-world outcome has the single strongest correlation with General Intelligence (r = +0.70 to +0.85)?',
    options: [
      'Income & Wealth Accumulation',
      'Standardized Academic Tests (SAT, ACT, GRE)',
      'Divorce & Marital Stability',
      'Health Literacy & Preventative Care',
    ],
    correctIndex: 1,
    factSummary: 'Outcome #1 · r = +0.70 to +0.85 · Strong Causal',
    explanation:
      'General standardized achievement batteries (SAT, ACT, GRE) correlate at r = +0.70 to +0.85 with g because they largely measure the same underlying fluid and crystallized reasoning ability.',
  },
  {
    id: 'p2-job-complexity',
    category: 'Career & Workplace',
    prompt:
      'Complex Job Performance & Training Success (#2, r = +0.50 to +0.70) is the strongest psychometric predictor of workplace performance. How does its correlation change with job complexity?',
    options: [
      'It is stronger for simple routine jobs (+0.58) than complex roles (+0.23)',
      'It is identical (+0.40) across all job complexity levels',
      'It scales up with complexity: +0.58 for high-complexity roles vs. +0.23 for simple routines',
      'It drops to zero once an employee finishes onboarding training',
    ],
    correctIndex: 2,
    factSummary: 'Outcome #2 · +0.58 (complex) vs. +0.23 (simple)',
    explanation:
      'IQ predicts job performance most strongly in complex, cognitively demanding roles (r = +0.58) compared to simple routine tasks (r = +0.23), and this effect survives within-sibling controls.',
  },
  {
    id: 'p3-gpa-university',
    category: 'Academic Trajectory',
    prompt:
      'School Grades (GPA) correlate with g at +0.50 to +0.60 in elementary and high school, but drop to +0.35 to +0.45 in university. Why?',
    options: [
      'IQ stops mattering for learning after age 18',
      'Range restriction (university students are pre-selected) and a greater weight of conscientiousness',
      'University grading is purely random',
      'Within-sibling studies show IQ lowers university GPA',
    ],
    correctIndex: 1,
    factSummary: 'Outcome #3 · +0.50 to +0.60 → +0.35 to +0.45 in university',
    explanation:
      'Because university admissions select from the upper tail of ability (range restriction) and independent study relies heavily on conscientiousness, the correlation with GPA narrows from +0.50–0.60 to +0.35–0.45.',
  },
  {
    id: 'p4-sibling-method',
    category: 'Causal Inference',
    prompt:
      'How do researchers separate the true causal effect of IQ on life outcomes from family wealth, neighborhood, and parenting?',
    options: [
      'By comparing strangers with the same height',
      'By using within-sibling studies (comparing brothers/sisters raised in the same home)',
      'By removing all participants who attended college',
      'By measuring reaction time instead of IQ',
    ],
    correctIndex: 1,
    factSummary: 'Within-Sibling Controls Hold Family Environment Constant',
    explanation:
      'Within-sibling studies compare brothers or sisters raised in the same household, holding family wealth, neighborhood, and parenting constant. Even within the same family, the higher-IQ sibling consistently attains more schooling, higher-complexity jobs, and higher income.',
  },
  {
    id: 'p5-income-wealth',
    category: 'Financial Outcomes',
    prompt:
      'Income & Wealth Accumulation correlates with IQ at r = +0.20 to +0.35 (#9) and strengthens with age. Roughly what share of the raw income & education correlation is accounted for by family wealth?',
    options: ['0% — family wealth plays no role', '~5–10%', '~30–40%', '~95%'],
    correctIndex: 2,
    factSummary: 'Outcome #9 · r = +0.20 to +0.35 · Strong Causal',
    explanation:
      'Within-sibling studies confirm a genuine causal effect of IQ on income and avoiding high-interest debt/bankruptcy, though family wealth accounts for ~30–40% of the raw income and education correlations.',
  },
  {
    id: 'p6-mortality',
    category: 'Longevity & Health',
    prompt:
      'All-Cause Mortality (#14, r = −0.20 to −0.25) shows a consistent link with youth IQ. Roughly how much lower is mortality risk per +15 IQ points (+1 SD)?',
    options: [
      '~2–3% lower risk of death',
      '~20–24% lower risk of death at any given age',
      '~65–70% lower risk of death',
      '0% — mortality is unrelated to youth IQ in sibling studies',
    ],
    correctIndex: 1,
    factSummary: 'Outcome #14 · ~20–24% lower mortality per +1 SD IQ',
    explanation:
      'Each 15-point (1 SD) increase in youth IQ corresponds to a ~20–24% lower risk of death at any given age. Sibling studies confirm this effect, which is indirectly mediated by entering safer jobs, understanding medical advice, and avoiding chronic health risks.',
  },
  {
    id: 'p7-dementia-reserve',
    category: 'Mental Health & Aging',
    prompt:
      'Why is Psychiatric Vulnerability & Dementia Onset (#15, r = −0.15 to −0.25) classified as "Reverse Causality or Buffer Effect" rather than a direct root cause?',
    options: [
      'Higher IQ prevents Alzheimer’s brain pathology from forming',
      'Higher IQ provides "cognitive reserve" that masks dementia symptoms longer, while lower youth IQ can be an early prodrome of conditions like schizophrenia',
      'Dementia only affects people with IQ above 130',
      'Psychiatric conditions raise adult IQ by 10 points',
    ],
    correctIndex: 1,
    factSummary: 'Outcome #15 · r = −0.15 to −0.25 · Reverse / Buffer',
    explanation:
      'Higher IQ does not stop Alzheimer’s pathology—it provides cognitive reserve that delays clinical symptoms. Conversely, a lower youth IQ score is often an early warning sign (prodrome) of underlying neurodevelopmental conditions like schizophrenia rather than the root cause.',
  },
  {
    id: 'p8-crime',
    category: 'Legal & Behavioral',
    prompt:
      'Criminal Offending & Incarceration (#11) correlates at r = −0.20 to −0.30, with offender populations averaging ~8–10 IQ points lower. What happens in within-sibling studies?',
    options: [
      'The correlation doubles to −0.60',
      'The link is cut roughly in half, showing neighborhood, parenting, and impulsivity drive much of the effect',
      'The link reverses for violent offenses',
      'White-collar crime shows the strongest negative IQ correlation',
    ],
    correctIndex: 1,
    factSummary: 'Outcome #11 · r = −0.20 to −0.30 · Heavily Confounded',
    explanation:
      'While the link is strongest for chronic/violent offenses (and minimal for white-collar crime), comparing siblings raised in the same home cuts the link to crime and early parenthood roughly in half.',
  },
  {
    id: 'p9-smoking-substances',
    category: 'Health Behavior',
    prompt:
      'How does youth IQ relate to Heavy Smoking & Substance Dependence (#17, r = −0.15 to −0.25) compared to mild alcohol or cannabis experimentation?',
    options: [
      'Higher youth IQ strongly predicts heavy smoking and severe dependence',
      'Lower youth IQ predicts persistent smoking and severe dependence, whereas mild alcohol or cannabis experimentation shows near-zero or slightly positive links',
      'All substance use correlates identically at −0.40',
      'Youth IQ only predicts caffeine intake',
    ],
    correctIndex: 1,
    factSummary: 'Outcome #17 · r = −0.15 to −0.25 · Moderate / Indirect',
    explanation:
      'Lower youth IQ predicts persistent smoking and severe alcohol/drug dependence, mediated by health literacy and risk management—whereas mild experimentation with alcohol or cannabis shows near-zero or slightly positive correlations.',
  },
  {
    id: 'p10-attitudes',
    category: 'Social & Civic Attitudes',
    prompt:
      'Dogmatism, Prejudice & Authoritarianism (#8, r = −0.25 to −0.35) and Political Knowledge (#13, r = +0.20 to +0.30) correlate with IQ. What actually drives most of those links?',
    options: [
      'Years of formal schooling rather than raw IQ alone',
      'Brain volume alone',
      'Birth weight alone',
      'Accidental injury rates',
    ],
    correctIndex: 0,
    factSummary: 'Outcomes #8 & #13 · Heavily Confounded / Schooling-Driven',
    explanation:
      'Sibling studies show that social and political attitudes (#8, #13) shrink sharply within families and are mostly driven by years of formal schooling rather than raw g.',
  },
  {
    id: 'p11-health-safety',
    category: 'Health & Safety',
    prompt:
      'Which outcomes are classified as having "Moderate / Indirect Causal Evidence" because IQ helps people understand medical advice and avoid physical hazards?',
    options: [
      'Standardized tests, GPA, and occupational prestige',
      'Health literacy, all-cause mortality, accidental injury, and heavy smoking',
      'Divorce and political knowledge',
      'Dementia pathology and schizophrenia',
    ],
    correctIndex: 1,
    factSummary: 'Outcomes #7, #14, #16, #17 · Moderate / Indirect Causal',
    explanation:
      'IQ does not directly protect the body biologically; instead, higher IQ causes people to enter safer occupations, comprehend complex medical regimens (#7), avoid fatal accidents (#16) and persistent smoking (#17), and live longer (#14).',
  },
  {
    id: 'p12-weakest-outcome',
    category: 'Relationships',
    prompt:
      'Which outcome has the WEAKEST correlation with General Intelligence on the 18-outcome list (r = −0.10 to −0.15)?',
    options: [
      'School Dropout & Functional Illiteracy',
      'Chronic Unemployment & Welfare Reliance',
      'Divorce & Marital Instability',
      'Health Literacy & Preventative Care',
    ],
    correctIndex: 2,
    factSummary: 'Outcome #18 · r = −0.10 to −0.15 · Heavily Confounded',
    explanation:
      'Divorce & Marital Instability (#18, r = −0.10 to −0.15) has only a weak negative correlation with IQ; marital stability is driven far more by emotional stability and conscientiousness than by g.',
  },
];

const BADGE_CLASSES: Record<FactRow['badgeTone'], string> = {
  slate: 'bg-slate-100 text-slate-700',
  emerald: 'bg-emerald-50 text-emerald-800',
  blue: 'bg-blue-50 text-blue-800',
  amber: 'bg-amber-50 text-amber-800',
  violet: 'bg-violet-50 text-violet-800',
};

interface SingleQuizState {
  currentIndex: number;
  selectedOption: number | null;
  answers: (number | null)[];
  isComplete: boolean;
}

const QUIZ_STORAGE_KEY = 'matricat_quiz_progress_v1';

interface QuizProgressSnapshot {
  topic?: QuizTopic;
  predictors?: SingleQuizState;
  predictions?: SingleQuizState;
  measurements?: SingleQuizState;
  nonPredictions?: SingleQuizState;
}

function createInitialState(len: number): SingleQuizState {
  return {
    currentIndex: 0,
    selectedOption: null,
    answers: new Array(len).fill(null),
    isComplete: false,
  };
}

function sanitizeQuizState(saved: SingleQuizState | undefined, len: number): SingleQuizState {
  if (!saved || !Array.isArray(saved.answers) || saved.answers.length !== len) {
    return createInitialState(len);
  }
  const currentIndex =
    typeof saved.currentIndex === 'number' && saved.currentIndex >= 0 && saved.currentIndex < len
      ? saved.currentIndex
      : 0;
  return {
    currentIndex,
    selectedOption: typeof saved.selectedOption === 'number' ? saved.selectedOption : null,
    answers: saved.answers,
    isComplete: Boolean(saved.isComplete),
  };
}

function loadQuizProgress(): QuizProgressSnapshot | null {
  try {
    const raw = window.localStorage.getItem(QUIZ_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QuizProgressSnapshot;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function PredictorsQuizView({
  initialTopic = 'predictors',
  onBackHome,
}: PredictorsQuizViewProps) {
  const [savedProgress] = useState<QuizProgressSnapshot | null>(() => loadQuizProgress());
  const [topic, setTopic] = useState<QuizTopic>(() => savedProgress?.topic ?? initialTopic);
  const [showReferenceTable, setShowReferenceTable] = useState(false);

  const [predictorsState, setPredictorsState] = useState<SingleQuizState>(() =>
    sanitizeQuizState(savedProgress?.predictors, PREDICTORS_QUESTIONS.length)
  );
  const [predictionsState, setPredictionsState] = useState<SingleQuizState>(() =>
    sanitizeQuizState(savedProgress?.predictions, PREDICTIONS_QUESTIONS.length)
  );

  const [measurementsState, setMeasurementsState] = useState<SingleQuizState>(() =>
    sanitizeQuizState(savedProgress?.measurements, MEASUREMENTS_QUESTIONS.length)
  );
  const [nonPredictionsState, setNonPredictionsState] = useState<SingleQuizState>(() =>
    sanitizeQuizState(savedProgress?.nonPredictions, NON_PREDICTIONS_QUESTIONS.length)
  );

  useEffect(() => {
    setTopic(initialTopic);
  }, [initialTopic]);

  useEffect(() => {
    try {
      const payload: QuizProgressSnapshot = {
        topic,
        predictors: predictorsState,
        predictions: predictionsState,
        measurements: measurementsState,
        nonPredictions: nonPredictionsState,
      };
      window.localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [topic, predictorsState, predictionsState, measurementsState, nonPredictionsState]);

  const questions =
    topic === 'predictors'
      ? PREDICTORS_QUESTIONS
      : topic === 'predictions'
        ? PREDICTIONS_QUESTIONS
        : topic === 'measurements'
          ? MEASUREMENTS_QUESTIONS
          : NON_PREDICTIONS_QUESTIONS;
  const tableRows =
    topic === 'predictors'
      ? PREDICTOR_TABLE
      : topic === 'predictions'
        ? PREDICTION_TABLE
        : topic === 'measurements'
          ? MEASUREMENTS_TABLE
          : NON_PREDICTIONS_TABLE;
  const activeState =
    topic === 'predictors'
      ? predictorsState
      : topic === 'predictions'
        ? predictionsState
        : topic === 'measurements'
          ? measurementsState
          : nonPredictionsState;
  const setActiveState =
    topic === 'predictors'
      ? setPredictorsState
      : topic === 'predictions'
        ? setPredictionsState
        : topic === 'measurements'
          ? setMeasurementsState
          : setNonPredictionsState;

  const currentQuestion = questions[activeState.currentIndex];
  const hasSubmitted = activeState.selectedOption !== null;
  const correctCount = activeState.answers.reduce<number>(
    (acc, ans, idx) => acc + (ans === questions[idx].correctIndex ? 1 : 0),
    0
  );

  const handleSelectOption = (optIdx: number) => {
    if (hasSubmitted) return;
    setActiveState((prev) => {
      const nextAnswers = [...prev.answers];
      nextAnswers[prev.currentIndex] = optIdx;
      return { ...prev, selectedOption: optIdx, answers: nextAnswers };
    });
  };

  const handleNext = () => {
    if (!hasSubmitted) return;
    setActiveState((prev) => {
      if (prev.currentIndex + 1 >= questions.length) {
        return { ...prev, isComplete: true };
      }
      return {
        ...prev,
        currentIndex: prev.currentIndex + 1,
        selectedOption: null,
      };
    });
  };

  const handleRestart = () => {
    setActiveState(createInitialState(questions.length));
  };

  // Keyboard support: 1-4 selects option, Enter advances
  useEffect(() => {
    if (activeState.isComplete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (!hasSubmitted && e.key >= '1' && e.key <= '4') {
        handleSelectOption(Number(e.key) - 1);
      } else if (e.key === 'Enter' && hasSubmitted) {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const progressPct = Math.round(
    ((activeState.isComplete
      ? questions.length
      : activeState.currentIndex + (hasSubmitted ? 1 : 0)) /
      questions.length) *
      100
  );

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Assessments
          </button>
          <p className="text-xs font-medium text-slate-500">
            Educational Quizzes <span aria-hidden="true">·</span> Behavioral Genetics, Outcomes &amp; CHC Measurement
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {topic === 'predictors'
              ? 'What Predicts General Intelligence (g)?'
              : topic === 'predictions'
                ? 'What Does General Intelligence (g) Predict?'
                : topic === 'measurements'
                  ? 'How Is IQ Measured (CHC & g-Loading)?'
                  : 'What Does IQ NOT Predict?'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            {topic === 'predictors'
              ? 'Test your intuition on which genetic, developmental, neurobiological, and environmental factors correlate with Full-Scale IQ—and which ones are actually causal.'
              : topic === 'predictions'
                ? 'Test your intuition on which educational, career, health, financial, and longevity outcomes IQ predicts—and what survives within-sibling causal controls.'
                : topic === 'measurements'
                  ? 'Test your knowledge of clinical IQ batteries (WAIS, SB5, WJ IV, Raven’s) and how strongly each CHC cognitive subcategory correlates with g.'
                  : 'Test your intuition on the major psychological, social, and behavioral traits that are nearly independent of IQ (r ≈ 0.00–0.15) yet drive happiness, status, and mastery.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowReferenceTable((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
          {showReferenceTable
            ? 'Hide Fact Sheet'
            : `View ${tableRows.length}-${
                topic === 'predictors'
                  ? 'Predictor'
                  : topic === 'predictions'
                    ? 'Outcome'
                    : topic === 'measurements'
                      ? 'Subcategory'
                      : 'Trait'
              } Fact Sheet`}
          {showReferenceTable ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Topic Switcher */}
      <div
        role="tablist"
        aria-label="Quiz Topic"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
      >
        <button
          type="button"
          role="tab"
          aria-selected={topic === 'predictors'}
          onClick={() => setTopic('predictors')}
          className={`px-3 py-2.5 rounded-md text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            topic === 'predictors'
              ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 border border-transparent'
          }`}
        >
          <span className="block text-sm font-semibold">1. Predictors of IQ</span>
          <span className="block text-xs text-slate-500">
            Genetics, schooling &amp; toxins
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={topic === 'predictions'}
          onClick={() => setTopic('predictions')}
          className={`px-3 py-2.5 rounded-md text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            topic === 'predictions'
              ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 border border-transparent'
          }`}
        >
          <span className="block text-sm font-semibold">2. Outcomes Predicted</span>
          <span className="block text-xs text-slate-500">
            Career, income &amp; longevity
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={topic === 'measurements'}
          onClick={() => setTopic('measurements')}
          className={`px-3 py-2.5 rounded-md text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            topic === 'measurements'
              ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 border border-transparent'
          }`}
        >
          <span className="block text-sm font-semibold">3. Measurements of IQ</span>
          <span className="block text-xs text-slate-500">
            Clinical scales &amp; g-loadings
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={topic === 'non_predictions'}
          onClick={() => setTopic('non_predictions')}
          className={`px-3 py-2.5 rounded-md text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            topic === 'non_predictions'
              ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 border border-transparent'
          }`}
        >
          <span className="block text-sm font-semibold">4. What IQ Doesn&apos;t Predict</span>
          <span className="block text-xs text-slate-500">
            Personality, grit &amp; happiness
          </span>
        </button>
      </div>

      {/* Collapsible Full Fact Sheet */}
      {showReferenceTable && (
        <section
          aria-label="Reference Fact Sheet"
          className="bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-slate-700">
              {topic === 'predictors'
                ? 'Ranked Predictors of g / Full-Scale IQ (Excluding Cognitive Subskills)'
                : topic === 'predictions'
                  ? 'Outcomes Predicted by General Intelligence (g / Full-Scale IQ)'
                  : topic === 'measurements'
                    ? 'CHC Cognitive Subcategories Ranked by g-Loading'
                    : 'Traits & Factors Nearly Independent of IQ (r ≈ 0.00–0.20)'}
            </h2>
            <span className="text-[11px] text-slate-500">
              {topic === 'measurements'
                ? 'Ordered from highest to lowest g-loading'
                : topic === 'non_predictions'
                  ? 'Strong independent drivers of life trajectory'
                  : 'Ordered by overall correlation strength |r|'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">
                    {topic === 'predictors'
                      ? 'Predictor'
                      : topic === 'predictions'
                        ? 'Outcome Predicted'
                        : topic === 'measurements'
                          ? 'Cognitive Subcategory'
                          : 'Trait / Factor'}
                  </th>
                  <th className="py-2.5 px-3">
                    {topic === 'measurements'
                      ? 'g-loading'
                      : topic === 'non_predictions'
                        ? 'r with IQ'
                        : 'r'}
                  </th>
                  <th className="py-2.5 px-3">
                    {topic === 'measurements'
                      ? 'Framework'
                      : topic === 'non_predictions'
                        ? 'Primary Domain'
                        : 'Causal Status'}
                  </th>
                  <th className="py-2.5 px-3">
                    {topic === 'measurements'
                      ? 'What It Measures & Example Subtests'
                      : topic === 'non_predictions'
                        ? 'Positive Outcomes It Strongly Predicts'
                        : 'Mechanism & Key Pattern'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tableRows.map((row) => (
                  <tr key={row.rank} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-mono text-slate-400">{row.rank}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                      {row.item}
                    </td>
                    <td
                      className={`py-2.5 px-3 font-mono font-semibold whitespace-nowrap ${
                        row.direction === '+' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {row.r}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded font-medium text-[11px] ${BADGE_CLASSES[row.badgeTone]}`}
                      >
                        {row.causalStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 min-w-[260px]">{row.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Interactive Quiz Card */}
      {!activeState.isComplete ? (
        <section
          aria-label="Quiz Question"
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7 space-y-5"
        >
          {/* Progress Header */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold text-slate-900">
                  {`Question ${activeState.currentIndex + 1} / ${questions.length}`}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-medium text-blue-700">{currentQuestion.category}</span>
              </div>
              <span className="font-mono tabular-nums text-slate-500">
                {`Score: ${correctCount} / ${activeState.currentIndex + (hasSubmitted ? 1 : 0)}`}
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-700 transition-all duration-200"
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </div>
          </div>

          {/* Question Prompt */}
          <h2 className="text-base sm:text-lg font-semibold text-slate-900 leading-snug">
            {currentQuestion.prompt}
          </h2>

          {/* Answer Options */}
          <div role="radiogroup" aria-label="Quiz options" className="space-y-2.5">
            {currentQuestion.options.map((opt, idx) => {
              const isChosen = activeState.selectedOption === idx;
              const isCorrectOpt = idx === currentQuestion.correctIndex;

              let classes =
                'border-slate-200 bg-white hover:border-blue-500 hover:bg-slate-50/70 text-slate-800';
              if (hasSubmitted) {
                if (isCorrectOpt) {
                  classes =
                    'border-emerald-600 bg-emerald-50/70 text-emerald-950 ring-1 ring-emerald-500';
                } else if (isChosen) {
                  classes = 'border-rose-500 bg-rose-50/70 text-rose-950 ring-1 ring-rose-500';
                } else {
                  classes = 'border-slate-200 bg-slate-50/50 text-slate-400';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  role="radio"
                  aria-checked={isChosen}
                  disabled={hasSubmitted}
                  onClick={() => handleSelectOption(idx)}
                  className={`w-full text-left px-4 py-3 rounded-lg border transition-all flex items-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${classes}`}
                >
                  <span className="font-mono text-xs font-semibold mt-0.5 shrink-0 opacity-75">
                    {idx + 1}.
                  </span>
                  <span className="text-sm leading-snug flex-1">{opt}</span>
                  {hasSubmitted && isCorrectOpt && (
                    <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  {hasSubmitted && isChosen && !isCorrectOpt && (
                    <X className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Explanation Reveal */}
          {hasSubmitted && (
            <div
              role="status"
              className={`rounded-lg border p-4 space-y-1.5 ${
                activeState.selectedOption === currentQuestion.correctIndex
                  ? 'bg-emerald-50/60 border-emerald-200'
                  : 'bg-rose-50/60 border-rose-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`text-sm font-semibold ${
                    activeState.selectedOption === currentQuestion.correctIndex
                      ? 'text-emerald-900'
                      : 'text-rose-900'
                  }`}
                >
                  {activeState.selectedOption === currentQuestion.correctIndex
                    ? 'Correct'
                    : 'Incorrect'}
                </span>
                <span className="font-mono text-xs font-medium text-slate-700">
                  {currentQuestion.factSummary}
                </span>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {currentQuestion.explanation}
              </p>
            </div>
          )}

          {/* Footer Action */}
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-400">
              {hasSubmitted ? 'Press Enter to continue' : 'Keys 1–4 to answer'}
            </span>
            <button
              type="button"
              disabled={!hasSubmitted}
              onClick={handleNext}
              className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                hasSubmitted
                  ? 'bg-blue-700 text-white hover:bg-blue-800'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
            >
              {activeState.currentIndex + 1 >= questions.length ? 'Finish Quiz' : 'Next Question'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      ) : (
        /* Completion Summary */
        <section
          aria-label="Quiz Summary"
          className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <p className="text-xs font-medium text-slate-500">Quiz Completed</p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900">
                {`You scored ${correctCount} out of ${questions.length} (${Math.round(
                  (correctCount / questions.length) * 100
                )}%)`}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Retake Quiz
              </button>
              <button
                type="button"
                onClick={() => setTopic(topic === 'predictors' ? 'predictions' : 'predictors')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                {topic === 'predictors' ? 'Try Outcomes Quiz →' : 'Try Predictors Quiz →'}
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                Explore Assessments
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {topic === 'predictors' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="border border-slate-200 rounded-lg p-4 space-y-1.5">
                <h3 className="font-semibold text-slate-900">Non-Causal Markers (#1, #2, #3)</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Identical twin IQ (+0.75 to +0.86), childhood IQ (+0.70 to +0.85), and mid-parent
                  IQ (+0.50 to +0.70) are repeated measurements of shared genetics and development,
                  not root causes.
                </p>
              </div>
              <div className="border border-emerald-200 bg-emerald-50/40 rounded-lg p-4 space-y-1.5">
                <h3 className="font-semibold text-emerald-950">Proven Causal Drivers (#7–#14)</h3>
                <p className="text-xs text-emerald-900/90 leading-relaxed">
                  Prenatal teratogens, brain structure, TBI, heavy metals/pollution, micronutrient
                  deficits, polygenic variants, prematurity/hypoxia, and severe childhood infections
                  directly build or damage neural hardware.
                </p>
              </div>
              <div className="border border-blue-200 bg-blue-50/40 rounded-lg p-4 space-y-1.5">
                <h3 className="font-semibold text-blue-950">Causal, Yet Bidirectional (#4, #5, #15)</h3>
                <p className="text-xs text-blue-900/90 leading-relaxed">
                  Compulsory-schooling reforms prove education adds ~1–5 IQ points/year, and
                  foster-care trials prove severe early neglect lowers IQ, though observational
                  schooling correlations are inflated by selection.
                </p>
              </div>
              <div className="border border-amber-200 bg-amber-50/40 rounded-lg p-4 space-y-1.5">
                <h3 className="font-semibold text-amber-950">Heavily Confounded (#6, #16)</h3>
                <p className="text-xs text-amber-900/90 leading-relaxed">
                  Childhood SES (+0.35 to +0.45) is heavily confounded by shared family genetics,
                  while Openness to Experience (+0.20) is bidirectional—higher IQ makes intellectual
                  curiosity more rewarding.
                </p>
              </div>
            </div>
          ) : topic === 'predictions' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="border border-emerald-200 bg-emerald-50/40 rounded-lg p-4 space-y-1.5">
                <h3 className="font-semibold text-emerald-950">
                  Strong Causal Outcomes (#1–#6, #9, #10)
                </h3>
                <p className="text-xs text-emerald-900/90 leading-relaxed">
                  Within-sibling studies confirm that the higher-IQ sibling consistently earns
                  higher grades, attains more schooling, performs better in complex jobs (+0.58),
                  earns more, and avoids chronic unemployment.
                </p>
              </div>
              <div className="border border-blue-200 bg-blue-50/40 rounded-lg p-4 space-y-1.5">
                <h3 className="font-semibold text-blue-950">
                  Moderate / Indirect Causal (#7, #14, #16, #17)
                </h3>
                <p className="text-xs text-blue-900/90 leading-relaxed">
                  Each +1 SD (+15 IQ) in youth corresponds to ~20–24% lower mortality risk—mediated
                  by safer jobs, better medical comprehension, fewer fatal accidents, and lower
                  persistent smoking.
                </p>
              </div>
              <div className="border border-amber-200 bg-amber-50/40 rounded-lg p-4 space-y-1.5">
                <h3 className="font-semibold text-amber-950">
                  Heavily Confounded (#8, #11, #12, #13, #18)
                </h3>
                <p className="text-xs text-amber-900/90 leading-relaxed">
                  Sibling comparisons cut links to crime and early parenthood roughly in half,
                  social/political attitudes are mostly driven by schooling, and divorce is driven
                  far more by personality than by g.
                </p>
              </div>
              <div className="border border-violet-200 bg-violet-50/40 rounded-lg p-4 space-y-1.5">
                <h3 className="font-semibold text-violet-950">
                  Reverse Causality / Buffer (#15)
                </h3>
                <p className="text-xs text-violet-900/90 leading-relaxed">
                  Lower youth IQ can be an early prodrome of neurodevelopmental conditions like
                  schizophrenia, while higher IQ provides cognitive reserve that delays clinical
                  dementia symptoms without preventing Alzheimer&apos;s pathology.
                </p>
              </div>
            </div>
          ) : topic === 'measurements' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="border border-emerald-200 bg-emerald-50/40 rounded-lg p-4 space-y-1.5">
                <h3 className="font-semibold text-emerald-950">
                  Clinical Gold Standards (r ≈ 0.90–0.95)
                </h3>
                <p className="text-xs text-emerald-900/90 leading-relaxed">
                  Multi-subtest batteries (WAIS-IV/5, WISC-V, SB5, WJ IV) capture g most
                  accurately; Raven&apos;s Progressive Matrices is the top single-format non-verbal
                  test (r ≈ 0.75–0.85).
                </p>
              </div>
              <div className="border border-blue-200 bg-blue-50/40 rounded-lg p-4 space-y-1.5">
                <h3 className="font-semibold text-blue-950">
                  Complexity Drives g-Loading
                </h3>
                <p className="text-xs text-blue-900/90 leading-relaxed">
                  Tasks requiring active rule inference and manipulation—Fluid Reasoning (0.85–0.95+),
                  Crystallized Intelligence (0.80–0.90), and Quantitative Reasoning (0.75–0.85)—load
                  highest on g.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 space-y-1.5 sm:col-span-2">
                <h3 className="font-semibold text-slate-900">
                  Processing Speed Is Distinct (0.45–0.60)
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Simple clerical and motor speed has the lowest g-loading, explaining why conditions
                  like ADHD or depression can selectively depress Processing Speed while leaving
                  Fluid and Verbal reasoning intact.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="border border-emerald-200 bg-emerald-50/40 rounded-lg p-4 space-y-1.5">
                <h3 className="font-semibold text-emerald-950">
                  Performance &amp; Mastery (#1, #5, #6)
                </h3>
                <p className="text-xs text-emerald-900/90 leading-relaxed">
                  Conscientiousness (r ≈ 0 with IQ), Self-Control &amp; Grit, and Deliberate
                  Practice multiply career and SES outcomes and drive peak domain mastery.
                </p>
              </div>
              <div className="border border-blue-200 bg-blue-50/40 rounded-lg p-4 space-y-1.5">
                <h3 className="font-semibold text-blue-950">
                  Happiness &amp; Social Status (#2, #3, #4)
                </h3>
                <p className="text-xs text-blue-900/90 leading-relaxed">
                  Emotional Stability (well-being r ≈ 0.40–0.50), Extraversion (leadership r ≈ 0.30),
                  and Close Social Relationships—not IQ—are the primary engines of human happiness and
                  social status.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 space-y-1.5 sm:col-span-2">
                <h3 className="font-semibold text-slate-900">
                  IQ Sets the Ceiling; Trajectory Is Non-Cognitive
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Agreeableness, Locus of Control, and Practical / Tacit Knowledge operate largely
                  independently of abstract book smarts yet shape trust, resilience, and workplace
                  navigation.
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      <p className="text-xs text-slate-500 leading-relaxed border-t border-slate-200 pt-4">
        <strong className="font-semibold text-slate-700">Source Note:</strong> The correlation
        ranges (<span className="font-mono">r</span>) and summaries in these educational quizzes were
        synthesized with AI (Gemini 4 Hydrogen Medium) from general psychometrics and
        behavioral-genetics literature for educational purposes. Exact effect sizes vary across
        samples and studies—treat these as approximate guides rather than primary citations.
      </p>
    </main>
  );
}
