export interface NavItem {
  id: string;
  label: string;
  href: string;
}

export interface ExperimentItem {
  id: string;
  title: string;
  description: string;
  visualType: 'generator' | 'operations' | 'sampling' | 'fourier';
  labPath: string;
}

export interface MathParameter {
  symbol: string;
  name: string;
  color: string;
}

export interface WorkflowStep {
  number: string;
  title: string;
  description: string;
  icon: 'signal' | 'sliders' | 'chart';
}

export interface BenefitItem {
  id: string;
  text: string;
  icon: 'flask' | 'lightbulb' | 'transform' | 'clock';
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'experiments', label: 'Experiments', href: '#experiments' },
  { id: 'how-it-works', label: 'How It Works', href: '#how-it-works' },
  { id: 'about', label: 'About', href: '#about' },
];

export const EXPERIMENTS: ExperimentItem[] = [
  {
    id: 'signal-generator',
    title: 'Signal Generator',
    description: 'Generate different electrical waveforms. Adjust amplitude, frequency and phase.',
    visualType: 'generator',
    labPath: '/lab',
  },
  {
    id: 'signal-operations',
    title: 'Signal Operations',
    description: 'Explore scaling, shifting, reversal, addition and multiplication.',
    visualType: 'operations',
    labPath: '/lab',
  },
  {
    id: 'sampling-aliasing',
    title: 'Sampling & Aliasing',
    description: 'Understand sampling frequency and the Nyquist criterion.',
    visualType: 'sampling',
    labPath: '/lab',
  },
  {
    id: 'fourier-explorer',
    title: 'Fourier Explorer',
    description: 'Discover how harmonics combine to construct periodic signals.',
    visualType: 'fourier',
    labPath: '/lab',
  },
];

export const MATH_PARAMETERS: MathParameter[] = [
  { symbol: 'A', name: 'Amplitude', color: '#38BDF8' },
  { symbol: 'f', name: 'Frequency', color: '#818CF8' },
  { symbol: 'φ', name: 'Phase', color: '#22D3EE' },
];

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    number: 'STEP 01',
    title: 'Select a Signal',
    description: 'Choose a waveform to begin your experiment.',
    icon: 'signal',
  },
  {
    number: 'STEP 02',
    title: 'Adjust Parameters',
    description: 'Tune amplitude, frequency and phase, and watch the signal respond.',
    icon: 'sliders',
  },
  {
    number: 'STEP 03',
    title: 'Visualize and Understand',
    description: 'Connect the equation to the waveform it produces.',
    icon: 'chart',
  },
];

export const BENEFITS: BenefitItem[] = [
  {
    id: 'experimentation',
    text: 'Learn through experimentation.',
    icon: 'flask',
  },
  {
    id: 'abstract-concepts',
    text: 'Understand abstract engineering concepts.',
    icon: 'lightbulb',
  },
  {
    id: 'transformations',
    text: 'Observe mathematical transformations.',
    icon: 'transform',
  },
  {
    id: 'own-pace',
    text: 'Explore signals at your own pace.',
    icon: 'clock',
  },
];
