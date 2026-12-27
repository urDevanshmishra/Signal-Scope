import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DiscreteTimeStemChart } from '../components/charts/DiscreteTimeStemChart';
import { SignalComparisonChart } from '../components/charts/SignalComparisonChart';
import { SignalLandmarks } from '../components/charts/SignalLandmarks';
import { SignalLineChart } from '../components/charts/SignalLineChart';
import { UnitImpulseVisualization } from '../components/charts/UnitImpulseVisualization';
import { DiscreteUnitSampleControls } from '../components/controls/DiscreteUnitSampleControls';
import { ExperimentPresetSelector } from '../components/controls/ExperimentPresetSelector';
import { NonPeriodicParameterControls } from '../components/controls/NonPeriodicParameterControls';
import { NonPeriodicSignalSelector } from '../components/controls/NonPeriodicSignalSelector';
import { ReconstructionControls } from '../components/controls/ReconstructionControls';
import { SamplingControls } from '../components/controls/SamplingControls';
import { SignalFamilySelector } from '../components/controls/SignalFamilySelector';
import { SignalParameterControls } from '../components/controls/SignalParameterControls';
import { SignalRepresentationSelector } from '../components/controls/SignalRepresentationSelector';
import { TimeRangeControls } from '../components/controls/TimeRangeControls';
import { WaveformSelector } from '../components/controls/WaveformSelector';
import { AliasingAnalysisPanel } from '../components/learning/AliasingAnalysisPanel';
import { DiscreteTimeLearningPanel } from '../components/learning/DiscreteTimeLearningPanel';
import { SamplingTheoryPanel } from '../components/learning/SamplingTheoryPanel';
import { SignalLearningPanel } from '../components/learning/SignalLearningPanel';
import {
  EquationBuilderWorkspace,
  INITIAL_EQUATION,
  parseInitialEquationExpression,
} from '../components/equation/EquationBuilderWorkspace';
import { FourierSeriesWorkspace } from '../components/fourier/FourierSeriesWorkspace';
import { CollapsibleSection } from '../components/ui/CollapsibleSection';
import { GlassNavbar } from '../components/navbar/GlassNavbar';
import { SiteFooter } from '../components/sections/SiteFooter';
import { DISCRETE_IMPULSE_EDUCATION_NOTE } from '../data/discreteTimeLearningContent';
import { getLearningContent } from '../data/signalLearningContent';
import type { SignalPreset } from '../data/signalPresets';
import { useResizeObserver } from '../hooks/useResizeObserver';
import {
  DEFAULT_SAMPLING_FREQUENCY_HZ,
  generateDiscreteTimeSamples,
  generateDiscreteUnitSampleData,
  getDiscreteIndexRange,
  type DiscreteUnitSampleParameters,
} from '../logic/discreteTime';
import { DEFAULT_EQUATION_TIME_RANGE } from '../logic/equationPlotData';
import type { ExpressionError, ParsedExpression } from '../logic/expressionParser';
import {
  DEFAULT_FOURIER_HARMONIC_ORDER,
  MAX_FOURIER_HARMONIC_ORDER,
  MIN_FOURIER_HARMONIC_ORDER,
} from '../logic/fourierSeries';
import {
  generateNonPeriodicPlotData,
  generateUnitImpulsePlotData,
} from '../logic/nonPeriodicPlotData';
import {
  isNonPeriodicSignalType,
  type NonPeriodicSignalParameters,
  type NonPeriodicSignalType,
} from '../logic/nonPeriodicSignals';
import {
  DEFAULT_RECONSTRUCTION_RADIUS,
  generateReconstructedSignalPoints,
} from '../logic/reconstruction';
import { generateSignalPlotData, type TimeRange } from '../logic/plotData';
import {
  isWaveformType,
  type SignalParameters,
  type SineParameters,
  type WaveformType,
} from '../logic/waveforms';
import {
  convertNonPeriodicPlotDataToChartPoints,
  convertSignalPlotDataToChartPoints,
} from '../utils/chartData';
import {
  convertDiscreteSamplesToStemData,
  convertDiscreteUnitSampleToStemData,
  convertToComparisonChartData,
} from '../utils/discreteChartData';
import type { LabWorkspaceTab } from '../utils/fourierDisplay';
import {
  GENERAL_NON_PERIODIC_EQUATIONS,
  areDefaultNonPeriodicParameters,
  calculateNonPeriodicYAxisBounds,
  createDefaultNonPeriodicParameters,
  formatSubstitutedNonPeriodicEquation,
  getNonPeriodicDescription,
  getNonPeriodicDisplayName,
  getNonPeriodicSignalProperties,
  type SignalFamily,
} from '../utils/nonPeriodicDisplay';
import {
  buildSamplingAnalysis,
  canReconstructSignal,
  formatFrequencyHz,
  getRecommendedReconstructionPointCount,
} from '../utils/samplingAnalysis';
import {
  DEFAULT_DISCRETE_UNIT_SAMPLE_PARAMETERS,
  buildContinuousSignalSource,
  formatDiscreteUnitSampleEquation,
  formatSampleCountLabel,
  formatSamplingFrequencyValue,
  formatSamplingInterval,
  type RepresentationMode,
} from '../utils/samplingDisplay';
import {
  DEFAULT_SIGNAL_PARAMETERS,
  GENERAL_SIGNAL_EQUATIONS,
  areDefaultNumericParameters,
  calculateDynamicYAxisBounds,
  formatSubstitutedSignalEquation,
  getSignalProperties,
  getWaveformDescription,
  getWaveformDisplayName,
  resetSignalNumericParameters,
} from '../utils/signalDisplay';
import { getNonPeriodicLandmarks, getPeriodicLandmarks } from '../utils/signalLandmarks';
import {
  createInitialFamilyTimeRanges,
  formatTimeRangeLabel,
  getDefaultTimeRangeForFamily,
  resetFamilyTimeRange,
  updateFamilyTimeRange,
  type FamilyTimeRanges,
} from '../utils/timeRange';

export function LabPage() {
  const [activeFamily, setActiveFamily] = useState<SignalFamily>('periodic');
  const [periodicParameters, setPeriodicParameters] = useState<SignalParameters>(() => ({
    ...DEFAULT_SIGNAL_PARAMETERS,
  }));
  const [nonPeriodicParameters, setNonPeriodicParameters] =
    useState<NonPeriodicSignalParameters>(() => createDefaultNonPeriodicParameters('unit-step'));
  const [familyTimeRanges, setFamilyTimeRanges] = useState<FamilyTimeRanges>(() =>
    createInitialFamilyTimeRanges(),
  );
  const [activePresetId, setActivePresetId] = useState<string | null>('basic-sine');

  // Phase 3 representation & sampling state (preserved across mode and family switches)
  const [representationMode, setRepresentationMode] = useState<RepresentationMode>('continuous');
  const [samplingFrequency, setSamplingFrequency] = useState<number>(DEFAULT_SAMPLING_FREQUENCY_HZ);
  const [discreteUnitSampleParameters, setDiscreteUnitSampleParameters] =
    useState<DiscreteUnitSampleParameters>(() => ({ ...DEFAULT_DISCRETE_UNIT_SAMPLE_PARAMETERS }));
  // Phase 4 reconstruction overlay toggle (off by default, preserved across mode switches)
  const [showReconstruction, setShowReconstruction] = useState<boolean>(false);

  // Phase 5B/6 top-level workspace tab, Equation Builder & Fourier state (all settings preserved across tabs)
  const [labWorkspaceTab, setLabWorkspaceTab] = useState<LabWorkspaceTab>('equation-builder');
  const equationDraftRef = useRef<string>(INITIAL_EQUATION);
  const [activeEquation, setActiveEquation] = useState<ParsedExpression>(
    parseInitialEquationExpression,
  );
  const [equationParseError, setEquationParseError] = useState<ExpressionError | null>(null);
  const [equationTimeRange, setEquationTimeRange] = useState<TimeRange>(() => ({
    ...DEFAULT_EQUATION_TIME_RANGE,
  }));
  const [fourierMaxHarmonicOrder, setFourierMaxHarmonicOrder] = useState<number>(
    DEFAULT_FOURIER_HARMONIC_ORDER,
  );
  const [selectedFourierHarmonicOrder, setSelectedFourierHarmonicOrder] = useState<number | null>(
    null,
  );

  const { ref: plotContainerRef, width: plotWidthPx } = useResizeObserver<HTMLDivElement>();
  const isCompactChart = plotWidthPx > 0 && plotWidthPx < 460;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleFamilyChange = useCallback((family: SignalFamily) => {
    setActiveFamily((prev) => (prev === family ? prev : family));
    setActivePresetId(null);
  }, []);

  const handleRepresentationModeChange = useCallback((mode: RepresentationMode) => {
    setRepresentationMode((prev) => (prev === mode ? prev : mode));
  }, []);

  const handleSamplingFrequencyApply = useCallback((nextFs: number) => {
    if (!Number.isFinite(nextFs) || nextFs <= 0) {
      return;
    }
    setSamplingFrequency((prev) => (prev === nextFs ? prev : nextFs));
  }, []);

  const handleDiscreteUnitSampleReset = useCallback(() => {
    setDiscreteUnitSampleParameters({ ...DEFAULT_DISCRETE_UNIT_SAMPLE_PARAMETERS });
  }, []);

  const handleToggleReconstruction = useCallback((nextShow: boolean) => {
    setShowReconstruction((prev) => (prev === nextShow ? prev : nextShow));
  }, []);

  const handleWorkspaceTabChange = useCallback((nextTab: LabWorkspaceTab) => {
    setLabWorkspaceTab((prev) => (prev === nextTab ? prev : nextTab));
  }, []);

  const handleFourierMaxHarmonicOrderChange = useCallback((nextOrder: number) => {
    if (!Number.isFinite(nextOrder) || !Number.isInteger(nextOrder)) {
      return;
    }
    const clamped = Math.min(
      MAX_FOURIER_HARMONIC_ORDER,
      Math.max(MIN_FOURIER_HARMONIC_ORDER, nextOrder),
    );
    setFourierMaxHarmonicOrder((prev) => (prev === clamped ? prev : clamped));
  }, []);

  const handleSwitchToPeriodicFromFourier = useCallback(() => {
    setActiveFamily('periodic');
  }, []);

  const handlePeriodicTimeRangeApply = useCallback((nextRange: TimeRange) => {
    setFamilyTimeRanges((prev) => updateFamilyTimeRange(prev, 'periodic', nextRange));
    setActivePresetId(null);
  }, []);

  const handleEquationDraftChange = useCallback((nextDraft: string) => {
    equationDraftRef.current = nextDraft;
  }, []);

  const handleEquationTimeRangeReset = useCallback(() => {
    setEquationTimeRange({ ...DEFAULT_EQUATION_TIME_RANGE });
  }, []);

  const handlePeriodicTimeRangeReset = useCallback(() => {
    setFamilyTimeRanges((prev) => resetFamilyTimeRange(prev, 'periodic'));
    setActivePresetId(null);
  }, []);

  const handleWaveformChange = useCallback((waveformType: WaveformType) => {
    if (!isWaveformType(waveformType)) {
      return;
    }
    setPeriodicParameters((prev) =>
      prev.waveformType === waveformType ? prev : { ...prev, waveformType },
    );
    setActivePresetId(null);
  }, []);

  const handlePeriodicParameterChange = useCallback((key: keyof SineParameters, value: number) => {
    if (!Number.isFinite(value)) {
      return;
    }
    setPeriodicParameters((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }));
    setActivePresetId(null);
  }, []);

  const handlePeriodicReset = useCallback(() => {
    setPeriodicParameters((prev) => resetSignalNumericParameters(prev.waveformType));
    setActivePresetId(null);
  }, []);

  const handleNonPeriodicSignalTypeChange = useCallback((signalType: NonPeriodicSignalType) => {
    if (!isNonPeriodicSignalType(signalType)) {
      return;
    }
    setNonPeriodicParameters((prev) =>
      prev.signalType === signalType ? prev : createDefaultNonPeriodicParameters(signalType),
    );
    setActivePresetId(null);
  }, []);

  const handleNonPeriodicParameterChange = useCallback(
    (nextParameters: NonPeriodicSignalParameters) => {
      setNonPeriodicParameters(nextParameters);
      setActivePresetId(null);
    },
    [],
  );

  const handleNonPeriodicReset = useCallback(() => {
    setNonPeriodicParameters((prev) => createDefaultNonPeriodicParameters(prev.signalType));
    setActivePresetId(null);
  }, []);

  const handleTimeRangeApply = useCallback(
    (nextRange: TimeRange) => {
      setFamilyTimeRanges((prev) => updateFamilyTimeRange(prev, activeFamily, nextRange));
      setActivePresetId(null);
    },
    [activeFamily],
  );

  const handleTimeRangeReset = useCallback(() => {
    setFamilyTimeRanges((prev) => resetFamilyTimeRange(prev, activeFamily));
    setActivePresetId(null);
  }, [activeFamily]);

  const handleSelectPreset = useCallback((preset: SignalPreset) => {
    if (preset.signalFamily === 'periodic') {
      setActiveFamily('periodic');
      setPeriodicParameters({ ...preset.parameters });
      setFamilyTimeRanges((prev) => updateFamilyTimeRange(prev, 'periodic', preset.timeRange));
    } else {
      setActiveFamily('non-periodic');
      setNonPeriodicParameters({ ...preset.parameters });
      setFamilyTimeRanges((prev) => updateFamilyTimeRange(prev, 'non-periodic', preset.timeRange));
    }
    setActivePresetId(preset.id);
  }, []);

  const periodicTimeRange = familyTimeRanges.periodic;
  const nonPeriodicTimeRange = familyTimeRanges['non-periodic'];
  const activeTimeRange = activeFamily === 'periodic' ? periodicTimeRange : nonPeriodicTimeRange;
  const activeDefaultTimeRange = getDefaultTimeRangeForFamily(activeFamily);
  const isSignalGeneratorActive = labWorkspaceTab === 'signal-generator';
  const needsContinuousPlot = representationMode !== 'discrete';
  const needsDiscreteData = representationMode !== 'continuous';
  const isImpulse =
    activeFamily === 'non-periodic' && nonPeriodicParameters.signalType === 'unit-impulse';

  // Periodic derived state (never depends on samplingFrequency)
  const isPeriodicDefault = useMemo(
    () => areDefaultNumericParameters(periodicParameters),
    [periodicParameters],
  );
  const periodicTitle = useMemo(
    () => getWaveformDisplayName(periodicParameters.waveformType),
    [periodicParameters.waveformType],
  );
  const periodicDescription = useMemo(
    () => getWaveformDescription(periodicParameters.waveformType),
    [periodicParameters.waveformType],
  );
  const periodicGeneralEq = GENERAL_SIGNAL_EQUATIONS[periodicParameters.waveformType];
  const periodicSubstitutedEq = useMemo(() => {
    if (!isSignalGeneratorActive) {
      return null;
    }
    try {
      return formatSubstitutedSignalEquation(periodicParameters);
    } catch {
      return periodicGeneralEq;
    }
  }, [isSignalGeneratorActive, periodicParameters, periodicGeneralEq]);
  const periodicProperties = useMemo(() => {
    if (!isSignalGeneratorActive) {
      return { info: null, error: null };
    }
    try {
      return { info: getSignalProperties(periodicParameters), error: null };
    } catch (error) {
      return {
        info: null,
        error: error instanceof Error ? error.message : 'Unable to determine signal properties.',
      };
    }
  }, [isSignalGeneratorActive, periodicParameters]);
  const periodicYBounds = useMemo(() => {
    if (!isSignalGeneratorActive) {
      return null;
    }
    try {
      return calculateDynamicYAxisBounds(periodicParameters);
    } catch {
      return { yMin: -1.2, yMax: 1.2 };
    }
  }, [isSignalGeneratorActive, periodicParameters]);
  const periodicPlotResult = useMemo(() => {
    if (
      !isSignalGeneratorActive ||
      !needsContinuousPlot ||
      activeFamily !== 'periodic' ||
      plotWidthPx <= 0
    ) {
      return { plotData: null, error: null };
    }
    try {
      return {
        plotData: generateSignalPlotData(periodicParameters, periodicTimeRange, plotWidthPx),
        error: null,
      };
    } catch (error) {
      return {
        plotData: null,
        error: error instanceof Error ? error.message : 'Failed to generate waveform data.',
      };
    }
  }, [
    isSignalGeneratorActive,
    needsContinuousPlot,
    activeFamily,
    periodicParameters,
    periodicTimeRange,
    plotWidthPx,
  ]);

  // Non-periodic derived state (never depends on samplingFrequency)
  const isNonPeriodicDefault = useMemo(
    () => areDefaultNonPeriodicParameters(nonPeriodicParameters),
    [nonPeriodicParameters],
  );
  const nonPeriodicTitle = useMemo(
    () => getNonPeriodicDisplayName(nonPeriodicParameters.signalType),
    [nonPeriodicParameters.signalType],
  );
  const nonPeriodicDescription = useMemo(
    () => getNonPeriodicDescription(nonPeriodicParameters.signalType),
    [nonPeriodicParameters.signalType],
  );
  const nonPeriodicGeneralEq = GENERAL_NON_PERIODIC_EQUATIONS[nonPeriodicParameters.signalType];
  const nonPeriodicSubstitutedEq = useMemo(() => {
    if (!isSignalGeneratorActive) {
      return null;
    }
    try {
      return formatSubstitutedNonPeriodicEquation(nonPeriodicParameters);
    } catch {
      return nonPeriodicGeneralEq;
    }
  }, [isSignalGeneratorActive, nonPeriodicParameters, nonPeriodicGeneralEq]);
  const nonPeriodicProperties = useMemo(() => {
    if (!isSignalGeneratorActive) {
      return { info: null, error: null };
    }
    try {
      return { info: getNonPeriodicSignalProperties(nonPeriodicParameters), error: null };
    } catch (error) {
      return {
        info: null,
        error: error instanceof Error ? error.message : 'Unable to determine signal properties.',
      };
    }
  }, [isSignalGeneratorActive, nonPeriodicParameters]);
  const nonPeriodicPlotResult = useMemo(() => {
    if (
      !isSignalGeneratorActive ||
      !needsContinuousPlot ||
      activeFamily !== 'non-periodic' ||
      nonPeriodicParameters.signalType === 'unit-impulse' ||
      plotWidthPx <= 0
    ) {
      return { plotData: null, error: null };
    }
    try {
      return {
        plotData: generateNonPeriodicPlotData(
          nonPeriodicParameters,
          nonPeriodicTimeRange,
          plotWidthPx,
        ),
        error: null,
      };
    } catch (error) {
      return {
        plotData: null,
        error: error instanceof Error ? error.message : 'Failed to generate signal data.',
      };
    }
  }, [
    isSignalGeneratorActive,
    needsContinuousPlot,
    activeFamily,
    nonPeriodicParameters,
    nonPeriodicTimeRange,
    plotWidthPx,
  ]);
  const nonPeriodicYBounds = useMemo(() => {
    if (!isSignalGeneratorActive || !nonPeriodicPlotResult.plotData) {
      return null;
    }
    try {
      return calculateNonPeriodicYAxisBounds(nonPeriodicPlotResult.plotData);
    } catch {
      return { yMin: -1.2, yMax: 1.2 };
    }
  }, [isSignalGeneratorActive, nonPeriodicPlotResult.plotData]);
  const impulsePlotResult = useMemo(() => {
    if (
      !isSignalGeneratorActive ||
      !needsContinuousPlot ||
      activeFamily !== 'non-periodic' ||
      nonPeriodicParameters.signalType !== 'unit-impulse'
    ) {
      return { data: null, error: null };
    }
    try {
      return {
        data: generateUnitImpulsePlotData(nonPeriodicParameters, nonPeriodicTimeRange),
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to prepare impulse data.',
      };
    }
  }, [
    isSignalGeneratorActive,
    needsContinuousPlot,
    activeFamily,
    nonPeriodicParameters,
    nonPeriodicTimeRange,
  ]);

  // Phase 3 discrete-time derived state (runs ONLY in discrete or compare modes while Signal Generator is active)
  const continuousSource = useMemo(() => {
    if (!isSignalGeneratorActive) {
      return null;
    }
    return buildContinuousSignalSource(activeFamily, periodicParameters, nonPeriodicParameters);
  }, [isSignalGeneratorActive, activeFamily, periodicParameters, nonPeriodicParameters]);

  const discreteIndexRangeResult = useMemo(() => {
    if (!isSignalGeneratorActive || !needsDiscreteData) {
      return { indexRange: null, error: null };
    }
    try {
      return {
        indexRange: getDiscreteIndexRange(activeTimeRange, samplingFrequency),
        error: null,
      };
    } catch (error) {
      return {
        indexRange: null,
        error: error instanceof Error ? error.message : 'Unable to calculate sample index range.',
      };
    }
  }, [isSignalGeneratorActive, needsDiscreteData, activeTimeRange, samplingFrequency]);

  const discreteSampleResult = useMemo(() => {
    if (!isSignalGeneratorActive || !needsDiscreteData || !continuousSource) {
      return { data: null, error: null };
    }
    try {
      return {
        data: generateDiscreteTimeSamples(continuousSource, samplingFrequency, activeTimeRange),
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to generate discrete samples.',
      };
    }
  }, [
    isSignalGeneratorActive,
    needsDiscreteData,
    continuousSource,
    samplingFrequency,
    activeTimeRange,
  ]);

  const discreteUnitSampleResult = useMemo(() => {
    if (
      !isSignalGeneratorActive ||
      !needsDiscreteData ||
      !isImpulse ||
      !discreteIndexRangeResult.indexRange
    ) {
      return { data: null, error: null };
    }
    try {
      return {
        data: generateDiscreteUnitSampleData(
          discreteUnitSampleParameters,
          discreteIndexRangeResult.indexRange,
        ),
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to generate discrete unit sample.',
      };
    }
  }, [
    isSignalGeneratorActive,
    needsDiscreteData,
    isImpulse,
    discreteUnitSampleParameters,
    discreteIndexRangeResult.indexRange,
  ]);

  const discreteStemResult = useMemo(() => {
    if (!isSignalGeneratorActive || !needsDiscreteData) {
      return { stemData: null, error: null };
    }
    try {
      if (isImpulse) {
        if (!discreteUnitSampleResult.data) {
          return { stemData: null, error: discreteUnitSampleResult.error };
        }
        return {
          stemData: convertDiscreteUnitSampleToStemData(
            discreteUnitSampleResult.data,
            samplingFrequency,
          ),
          error: null,
        };
      }
      if (representationMode !== 'discrete' || !discreteSampleResult.data) {
        return { stemData: null, error: discreteSampleResult.error };
      }
      return {
        stemData: convertDiscreteSamplesToStemData(discreteSampleResult.data),
        error: null,
      };
    } catch (error) {
      return {
        stemData: null,
        error: error instanceof Error ? error.message : 'Failed to prepare stem plot data.',
      };
    }
  }, [
    isSignalGeneratorActive,
    needsDiscreteData,
    isImpulse,
    representationMode,
    discreteSampleResult,
    discreteUnitSampleResult,
    samplingFrequency,
  ]);

  // Phase 4 sampling theory, aliasing, harmonic analysis, and reconstruction
  const canReconstruct = canReconstructSignal(activeFamily, nonPeriodicParameters.signalType);

  const samplingAnalysis = useMemo(() => {
    if (!isSignalGeneratorActive) {
      return null;
    }
    return buildSamplingAnalysis(
      activeFamily,
      periodicParameters,
      nonPeriodicParameters,
      samplingFrequency,
    );
  }, [
    isSignalGeneratorActive,
    activeFamily,
    periodicParameters,
    nonPeriodicParameters,
    samplingFrequency,
  ]);

  const aliasPlotResult = useMemo(() => {
    if (
      !isSignalGeneratorActive ||
      representationMode !== 'compare' ||
      !samplingAnalysis ||
      samplingAnalysis.kind !== 'sinusoid' ||
      !samplingAnalysis.aliasParameters ||
      plotWidthPx <= 0
    ) {
      return { points: undefined, label: undefined };
    }
    try {
      const aliasPlotData = generateSignalPlotData(
        samplingAnalysis.aliasParameters,
        periodicTimeRange,
        plotWidthPx,
      );
      const aliasChart = convertSignalPlotDataToChartPoints(
        aliasPlotData,
        samplingAnalysis.aliasParameters,
      );
      return {
        points: aliasChart.points,
        label: `Alias (${formatFrequencyHz(samplingAnalysis.aliasResult.aliasFrequencyHz)})`,
      };
    } catch {
      return { points: undefined, label: undefined };
    }
  }, [isSignalGeneratorActive, representationMode, samplingAnalysis, periodicTimeRange, plotWidthPx]);

  const reconstructedResult = useMemo(() => {
    if (
      !isSignalGeneratorActive ||
      representationMode !== 'compare' ||
      !showReconstruction ||
      !canReconstruct ||
      !discreteSampleResult.data
    ) {
      return { data: null, error: null };
    }
    try {
      const pointCount = getRecommendedReconstructionPointCount(
        activeTimeRange,
        discreteSampleResult.data.samplingInterval,
        plotWidthPx,
      );
      const data = generateReconstructedSignalPoints({
        samples: discreteSampleResult.data.samples,
        samplingInterval: discreteSampleResult.data.samplingInterval,
        timeRange: activeTimeRange,
        pointCount,
        radius: DEFAULT_RECONSTRUCTION_RADIUS,
      });
      return { data, error: null };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to reconstruct signal.',
      };
    }
  }, [
    isSignalGeneratorActive,
    representationMode,
    showReconstruction,
    canReconstruct,
    discreteSampleResult.data,
    activeTimeRange,
    plotWidthPx,
  ]);

  const reconstructedChartPoints = useMemo(() => {
    if (
      !isSignalGeneratorActive ||
      !reconstructedResult.data ||
      reconstructedResult.data.points.length < 2
    ) {
      return undefined;
    }
    return reconstructedResult.data.points.map((pt) => ({ x: pt.time, y: pt.value }));
  }, [isSignalGeneratorActive, reconstructedResult.data]);

  const comparisonContinuousPointsResult = useMemo(() => {
    if (!isSignalGeneratorActive || representationMode !== 'compare' || isImpulse) {
      return { points: null, error: null };
    }
    try {
      if (activeFamily === 'periodic') {
        if (!periodicPlotResult.plotData) {
          return { points: null, error: null };
        }
        return {
          points: convertSignalPlotDataToChartPoints(
            periodicPlotResult.plotData,
            periodicParameters,
          ).points,
          error: null,
        };
      }
      if (!nonPeriodicPlotResult.plotData) {
        return { points: null, error: null };
      }
      return {
        points: convertNonPeriodicPlotDataToChartPoints(nonPeriodicPlotResult.plotData).points,
        error: null,
      };
    } catch (error) {
      return {
        points: null,
        error: error instanceof Error ? error.message : 'Failed to prepare comparison data.',
      };
    }
  }, [
    isSignalGeneratorActive,
    representationMode,
    isImpulse,
    activeFamily,
    periodicParameters,
    periodicPlotResult.plotData,
    nonPeriodicPlotResult.plotData,
  ]);

  const comparisonResult = useMemo(() => {
    if (
      !isSignalGeneratorActive ||
      representationMode !== 'compare' ||
      isImpulse ||
      !discreteSampleResult.data
    ) {
      return { data: null, error: null };
    }
    if (comparisonContinuousPointsResult.error) {
      return { data: null, error: comparisonContinuousPointsResult.error };
    }
    if (!comparisonContinuousPointsResult.points) {
      return { data: null, error: null };
    }
    try {
      return {
        data: convertToComparisonChartData(
          comparisonContinuousPointsResult.points,
          discreteSampleResult.data,
          {
            aliasPoints: aliasPlotResult.points,
            reconstructedPoints: reconstructedChartPoints,
          },
        ),
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to prepare comparison data.',
      };
    }
  }, [
    isSignalGeneratorActive,
    representationMode,
    isImpulse,
    discreteSampleResult.data,
    comparisonContinuousPointsResult,
    aliasPlotResult.points,
    reconstructedChartPoints,
  ]);

  // Landmark & Learning derived state (memoized per family so unrelated changes never recompute)
  const periodicLandmarks = useMemo(() => {
    if (!isSignalGeneratorActive || activeFamily !== 'periodic') {
      return null;
    }
    try {
      return getPeriodicLandmarks(periodicParameters, periodicTimeRange);
    } catch {
      return null;
    }
  }, [isSignalGeneratorActive, activeFamily, periodicParameters, periodicTimeRange]);

  const nonPeriodicLandmarks = useMemo(() => {
    if (!isSignalGeneratorActive || activeFamily !== 'non-periodic') {
      return null;
    }
    try {
      return getNonPeriodicLandmarks(
        nonPeriodicParameters,
        nonPeriodicTimeRange,
        nonPeriodicPlotResult.plotData,
        impulsePlotResult.data,
      );
    } catch {
      return null;
    }
  }, [
    isSignalGeneratorActive,
    activeFamily,
    nonPeriodicParameters,
    nonPeriodicTimeRange,
    nonPeriodicPlotResult.plotData,
    impulsePlotResult.data,
  ]);

  const activeLandmarks = activeFamily === 'periodic' ? periodicLandmarks : nonPeriodicLandmarks;

  const activeLearningContent = useMemo(
    () =>
      getLearningContent(
        activeFamily,
        activeFamily === 'periodic'
          ? periodicParameters.waveformType
          : nonPeriodicParameters.signalType,
      ),
    [activeFamily, periodicParameters.waveformType, nonPeriodicParameters.signalType],
  );

  // Unified header/equation display variables
  const activeTitle =
    isImpulse && representationMode === 'discrete'
      ? 'Discrete Unit Sample'
      : activeFamily === 'periodic'
        ? periodicTitle
        : nonPeriodicTitle;
  const activeDescription =
    isImpulse && representationMode === 'discrete'
      ? 'Native discrete-time unit-sample sequence x[n] = K δ[n − n₀] defined over integer indices.'
      : isImpulse && representationMode === 'compare'
        ? 'Separate continuous-time Dirac delta distribution and discrete-time unit-sample sequence.'
        : activeFamily === 'periodic'
          ? periodicDescription
          : nonPeriodicDescription;
  const activeGeneralEq = activeFamily === 'periodic' ? periodicGeneralEq : nonPeriodicGeneralEq;
  const activeSubstitutedEq =
    activeFamily === 'periodic' ? periodicSubstitutedEq : nonPeriodicSubstitutedEq;
  const discreteUnitSampleEq = useMemo(
    () => formatDiscreteUnitSampleEquation(discreteUnitSampleParameters),
    [discreteUnitSampleParameters],
  );
  const activeTimeRangeLabel = formatTimeRangeLabel(activeTimeRange);
  const fsLabel = formatSamplingFrequencyValue(samplingFrequency);
  const tsLabel = formatSamplingInterval(1 / samplingFrequency);
  const activeKicker =
    representationMode === 'discrete'
      ? isImpulse
        ? 'DISCRETE-TIME UNIT SAMPLE SEQUENCE'
        : `DISCRETE-TIME SEQUENCE · Fₛ = ${fsLabel} HZ`
      : representationMode === 'compare'
        ? isImpulse
          ? 'SEPARATE IMPULSE REPRESENTATIONS'
          : `CONTINUOUS & DISCRETE COMPARISON · Fₛ = ${fsLabel} HZ`
        : activeFamily === 'periodic'
          ? periodicProperties.info?.isConstant
            ? 'CONSTANT SIGNAL'
            : 'CONTINUOUS-TIME PERIODIC SIGNAL'
          : isImpulse
            ? 'IDEAL DIRAC DELTA DISTRIBUTION'
            : nonPeriodicProperties.info?.isConstant
              ? 'CONSTANT SIGNAL'
              : 'NON-PERIODIC CONTINUOUS-TIME SIGNAL';

  const activeSamplingError =
    discreteIndexRangeResult.error ??
    (isImpulse ? discreteUnitSampleResult.error : discreteSampleResult.error);

  const renderPrimaryVisualization = () => {
    if (representationMode === 'discrete') {
      if (discreteStemResult.error || !discreteStemResult.stemData) {
        return (
          <div className="lab-chart-state lab-chart-state-error" role="alert">
            <p>Could not generate discrete-time sequence.</p>
            <p className="lab-chart-state-detail">{discreteStemResult.error}</p>
          </div>
        );
      }

      return (
        <DiscreteTimeStemChart
          stemData={discreteStemResult.stemData}
          datasetLabel={isImpulse ? 'δ[n]' : 'x[n]'}
          ariaLabel={
            isImpulse
              ? `Discrete unit sample ${discreteUnitSampleEq}`
              : `Discrete-time ${activeTitle} sampled at ${fsLabel} Hz over ${activeTimeRangeLabel}`
          }
          emptyTitle="No sample indices fall within this time window."
          emptyDetail={
            isImpulse
              ? 'Increase Fₛ or widen the time window to view discrete indices.'
              : 'Increase the sampling frequency Fₛ or widen the visible time window.'
          }
          isCompact={isCompactChart}
        />
      );
    }

    if (representationMode === 'compare') {
      if (isImpulse) {
        return (
          <div className="lab-impulse-compare-grid">
            <div className="lab-impulse-compare-panel">
              <p className="lab-impulse-compare-label">
                Continuous-Time · Ideal Dirac Delta: {activeSubstitutedEq}
              </p>
              {impulsePlotResult.error || !impulsePlotResult.data ? (
                <div className="lab-chart-state lab-chart-state-error" role="alert">
                  <p>Could not prepare impulse representation.</p>
                  <p className="lab-chart-state-detail">{impulsePlotResult.error}</p>
                </div>
              ) : (
                <UnitImpulseVisualization
                  impulseData={impulsePlotResult.data}
                  ariaLabel={`Continuous-time Dirac delta ${activeSubstitutedEq ?? ''} over ${activeTimeRangeLabel}`}
                />
              )}
            </div>

            <div className="lab-impulse-compare-panel">
              <p className="lab-impulse-compare-label">
                Discrete-Time · Separate Unit Sample: {discreteUnitSampleEq}
              </p>
              <div className="lab-impulse-compare-stem">
                {discreteStemResult.error || !discreteStemResult.stemData ? (
                  <div className="lab-chart-state lab-chart-state-error" role="alert">
                    <p>Could not generate discrete unit sample.</p>
                    <p className="lab-chart-state-detail">{discreteStemResult.error}</p>
                  </div>
                ) : (
                  <DiscreteTimeStemChart
                    stemData={discreteStemResult.stemData}
                    datasetLabel="δ[n]"
                    ariaLabel={`Discrete-time unit sample ${discreteUnitSampleEq}`}
                    isCompact={isCompactChart}
                  />
                )}
              </div>
              {discreteUnitSampleResult.data &&
              !discreteUnitSampleResult.data.impulseInRange &&
              discreteUnitSampleResult.data.indexRange.sampleCount > 0 ? (
                <p className="lab-impulse-note">
                  n₀ = {discreteUnitSampleParameters.sampleIndex} lies outside the displayed index
                  range [{discreteUnitSampleResult.data.indexRange.startIndex},{' '}
                  {discreteUnitSampleResult.data.indexRange.endIndex}].
                </p>
              ) : null}
            </div>

            <p className="lab-impulse-compare-note">{DISCRETE_IMPULSE_EDUCATION_NOTE}</p>
          </div>
        );
      }

      if (plotWidthPx <= 0) {
        return (
          <div className="lab-chart-state" role="status" aria-live="polite">
            <p>Preparing comparison display…</p>
          </div>
        );
      }

      const continuousErr =
        activeFamily === 'periodic' ? periodicPlotResult.error : nonPeriodicPlotResult.error;
      const compareErr = continuousErr ?? discreteSampleResult.error ?? comparisonResult.error;

      if (compareErr || !comparisonResult.data) {
        return (
          <div className="lab-chart-state lab-chart-state-error" role="alert">
            <p>Could not prepare continuous/discrete comparison.</p>
            <p className="lab-chart-state-detail">{compareErr}</p>
          </div>
        );
      }

      return (
        <SignalComparisonChart
          comparisonData={comparisonResult.data}
          aliasLabel={aliasPlotResult.label}
          ariaLabel={`Comparison of continuous ${activeTitle} and discrete samples at ${fsLabel} Hz over ${activeTimeRangeLabel}`}
          isCompact={isCompactChart}
        />
      );
    }

    // Default: Continuous-Time mode
    if (isImpulse) {
      return impulsePlotResult.error || !impulsePlotResult.data ? (
        <div className="lab-chart-state lab-chart-state-error" role="alert">
          <p>Could not prepare impulse representation.</p>
          <p className="lab-chart-state-detail">{impulsePlotResult.error}</p>
        </div>
      ) : (
        <UnitImpulseVisualization
          impulseData={impulsePlotResult.data}
          ariaLabel={`${activeTitle} ${activeSubstitutedEq ?? ''} over ${activeTimeRangeLabel}`}
        />
      );
    }

    if (plotWidthPx <= 0) {
      return (
        <div className="lab-chart-state" role="status" aria-live="polite">
          <p>Preparing waveform display…</p>
        </div>
      );
    }

    if (activeFamily === 'periodic') {
      return periodicPlotResult.error || !periodicPlotResult.plotData || !periodicYBounds ? (
        <div className="lab-chart-state lab-chart-state-error" role="alert">
          <p>Could not generate waveform data.</p>
          <p className="lab-chart-state-detail">{periodicPlotResult.error}</p>
        </div>
      ) : (
        <SignalLineChart
          plotData={periodicPlotResult.plotData}
          parameters={periodicParameters}
          yMin={periodicYBounds.yMin}
          yMax={periodicYBounds.yMax}
          ariaLabel={`${activeTitle} ${activeSubstitutedEq ?? ''} from ${activeTimeRangeLabel}`}
          isCompact={isCompactChart}
        />
      );
    }

    return nonPeriodicPlotResult.error || !nonPeriodicPlotResult.plotData || !nonPeriodicYBounds ? (
      <div className="lab-chart-state lab-chart-state-error" role="alert">
        <p>Could not generate signal data.</p>
        <p className="lab-chart-state-detail">{nonPeriodicPlotResult.error}</p>
      </div>
    ) : (
      <SignalLineChart
        nonPeriodicPlotData={nonPeriodicPlotResult.plotData}
        yMin={nonPeriodicYBounds.yMin}
        yMax={nonPeriodicYBounds.yMax}
        ariaLabel={`${activeTitle} ${activeSubstitutedEq ?? ''} from ${activeTimeRangeLabel}`}
        isCompact={isCompactChart}
      />
    );
  };

  return (
    <div className="app-shell">
      <GlassNavbar />

      <main className="lab-workspace-main">
        <div className="content-container">
          <header className="lab-header">
            <div className="lab-back-row">
              <Link to="/" className="lab-back-link">
                <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
                <span>Back to Home</span>
              </Link>
            </div>

            <div>
              <p className="section-kicker">
                {labWorkspaceTab === 'equation-builder'
                  ? 'LABORATORY · EQUATION TO WAVEFORM'
                  : labWorkspaceTab === 'fourier-series'
                    ? 'LABORATORY · FOURIER SERIES EXPLORER'
                    : 'LABORATORY · SIGNAL GENERATOR'}
              </p>
              <h1 className="lab-title">
                {labWorkspaceTab === 'equation-builder'
                  ? 'Equation Builder'
                  : labWorkspaceTab === 'fourier-series'
                    ? 'Fourier Series Explorer'
                    : 'Signal Generator'}
              </h1>
              <p className="lab-subtitle">
                {labWorkspaceTab === 'equation-builder'
                  ? 'Enter a mathematical equation and see the signal it produces.'
                  : labWorkspaceTab === 'fourier-series'
                    ? 'Build a periodic waveform from its sinusoidal components.'
                    : 'Explore five periodic waveforms and five non-periodic elementary signals in continuous time, discrete time, and side-by-side comparison mode.'}
              </p>
            </div>

            <div
              className="lab-workspace-tabs lab-workspace-tabs-three"
              role="tablist"
              aria-label="Laboratory workspace"
            >
              <button
                id="tab-equation-builder"
                type="button"
                role="tab"
                aria-selected={labWorkspaceTab === 'equation-builder'}
                aria-controls="panel-equation-builder"
                className={`lab-workspace-tab lab-workspace-tab-primary${labWorkspaceTab === 'equation-builder' ? ' is-active' : ''}`}
                onClick={() => handleWorkspaceTabChange('equation-builder')}
              >
                Equation Builder
              </button>
              <span className="lab-workspace-tab-divider" aria-hidden="true" />
              <div className="lab-workspace-secondary-group">
                <button
                  id="tab-signal-generator"
                  type="button"
                  role="tab"
                  aria-selected={labWorkspaceTab === 'signal-generator'}
                  aria-controls="panel-signal-generator"
                  className={`lab-workspace-tab lab-workspace-tab-secondary${labWorkspaceTab === 'signal-generator' ? ' is-active' : ''}`}
                  onClick={() => handleWorkspaceTabChange('signal-generator')}
                >
                  Signal Generator
                </button>
                <button
                  id="tab-fourier-series"
                  type="button"
                  role="tab"
                  aria-selected={labWorkspaceTab === 'fourier-series'}
                  aria-controls="panel-fourier-series"
                  className={`lab-workspace-tab lab-workspace-tab-secondary${labWorkspaceTab === 'fourier-series' ? ' is-active' : ''}`}
                  onClick={() => handleWorkspaceTabChange('fourier-series')}
                >
                  Fourier Series
                </button>
              </div>
            </div>
          </header>

          {labWorkspaceTab === 'equation-builder' ? (
            <div
              id="panel-equation-builder"
              role="tabpanel"
              aria-labelledby="tab-equation-builder"
            >
              <EquationBuilderWorkspace
                initialDraft={equationDraftRef.current}
                activeExpression={activeEquation}
                parseError={equationParseError}
                timeRange={equationTimeRange}
                onDraftChange={handleEquationDraftChange}
                onActiveExpressionChange={setActiveEquation}
                onParseErrorChange={setEquationParseError}
                onTimeRangeChange={setEquationTimeRange}
                onTimeRangeReset={handleEquationTimeRangeReset}
              />
            </div>
          ) : labWorkspaceTab === 'fourier-series' ? (
            <div
              id="panel-fourier-series"
              role="tabpanel"
              aria-labelledby="tab-fourier-series"
            >
              <FourierSeriesWorkspace
                activeFamily={activeFamily}
                periodicParameters={periodicParameters}
                periodicTimeRange={periodicTimeRange}
                samplingFrequency={samplingFrequency}
                maxHarmonicOrder={fourierMaxHarmonicOrder}
                selectedHarmonicOrder={selectedFourierHarmonicOrder}
                isPeriodicDefault={isPeriodicDefault}
                onWaveformChange={handleWaveformChange}
                onPeriodicParameterChange={handlePeriodicParameterChange}
                onPeriodicReset={handlePeriodicReset}
                onTimeRangeApply={handlePeriodicTimeRangeApply}
                onTimeRangeReset={handlePeriodicTimeRangeReset}
                onSamplingFrequencyApply={handleSamplingFrequencyApply}
                onMaxHarmonicOrderChange={handleFourierMaxHarmonicOrderChange}
                onSelectedHarmonicOrderChange={setSelectedFourierHarmonicOrder}
                onSwitchToPeriodic={handleSwitchToPeriodicFromFourier}
              />
            </div>
          ) : (
            <div
              id="panel-signal-generator"
              role="tabpanel"
              aria-labelledby="tab-signal-generator"
            >
          <div className="lab-selectors-bar">
            <SignalFamilySelector value={activeFamily} onChange={handleFamilyChange} />

            {activeFamily === 'periodic' ? (
              <WaveformSelector
                value={periodicParameters.waveformType}
                onChange={handleWaveformChange}
              />
            ) : (
              <NonPeriodicSignalSelector
                value={nonPeriodicParameters.signalType}
                onChange={handleNonPeriodicSignalTypeChange}
              />
            )}

            <ExperimentPresetSelector
              activePresetId={activePresetId}
              onSelectPreset={handleSelectPreset}
            />
          </div>

          <div className="lab-mode-bar">
            <SignalRepresentationSelector
              value={representationMode}
              onChange={handleRepresentationModeChange}
            />
          </div>

          {needsDiscreteData ? (
            <SamplingControls
              samplingFrequency={samplingFrequency}
              indexRange={discreteIndexRangeResult.indexRange}
              onApply={handleSamplingFrequencyApply}
              errorMessage={activeSamplingError}
            />
          ) : null}

          <div className="lab-grid">
            <div className="lab-main-col">
              <section className="lab-wave-card" aria-labelledby="waveform-heading">
                <div className="lab-wave-header">
                  <div className="lab-wave-heading-group">
                    <p className="lab-wave-kicker">{activeKicker}</p>
                    <h2 id="waveform-heading" className="lab-wave-title">
                      {activeTitle}
                    </h2>
                    <p className="lab-wave-description">{activeDescription}</p>
                  </div>
                </div>

                {representationMode === 'compare' ? (
                  <ReconstructionControls
                    enabled={showReconstruction}
                    canReconstruct={canReconstruct}
                    isAliased={
                      samplingAnalysis?.kind === 'sinusoid' ? samplingAnalysis.isAliased : false
                    }
                    isBandLimited={
                      samplingAnalysis?.kind === 'sinusoid' ||
                      samplingAnalysis?.kind === 'band-limited-sinc'
                    }
                    hasEdgeTruncation={reconstructedResult.data?.hasEdgeTruncation ?? false}
                    sourceSampleCount={reconstructedResult.data?.sourceSampleCount ?? 0}
                    radius={DEFAULT_RECONSTRUCTION_RADIUS}
                    onToggle={handleToggleReconstruction}
                  />
                ) : null}

                {representationMode === 'compare' &&
                showReconstruction &&
                reconstructedResult.error ? (
                  <p className="lab-validation-error" role="alert">
                    {reconstructedResult.error}
                  </p>
                ) : null}

                <div
                  ref={plotContainerRef}
                  className={`lab-chart-viewport${isImpulse && representationMode !== 'discrete' ? ' lab-chart-viewport-impulse' : ''}`}
                >
                  {renderPrimaryVisualization()}
                </div>

                {representationMode === 'continuous' &&
                activeFamily === 'periodic' &&
                periodicPlotResult.plotData ? (
                  <div className="lab-wave-meta">
                    <span>Window: {activeTimeRangeLabel}</span>
                    <span>
                      Resolution: {periodicPlotResult.plotData.resolution.pointCount.toLocaleString()} pts
                    </span>
                    {periodicPlotResult.plotData.resolution.resolutionLimited ? (
                      <span className="lab-wave-meta-note">
                        Resolution capped at safety limit.
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {representationMode === 'continuous' &&
                activeFamily === 'non-periodic' &&
                !isImpulse &&
                nonPeriodicPlotResult.plotData ? (
                  <div className="lab-wave-meta">
                    <span>Window: {activeTimeRangeLabel}</span>
                    <span>
                      Resolution:{' '}
                      {nonPeriodicPlotResult.plotData.resolution.samplePointCount.toLocaleString()} pts
                      {nonPeriodicPlotResult.plotData.resolution.criticalPointCount > 0
                        ? ` + ${nonPeriodicPlotResult.plotData.resolution.criticalPointCount} critical`
                        : ''}
                    </span>
                    {nonPeriodicPlotResult.plotData.resolution.resolutionLimited ? (
                      <span className="lab-wave-meta-note">
                        Resolution capped at safety limit.
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {representationMode === 'continuous' && isImpulse && impulsePlotResult.data ? (
                  <div className="lab-wave-meta">
                    <span>Ideal Dirac delta marker (SVG)</span>
                    <span>Window: {activeTimeRangeLabel}</span>
                  </div>
                ) : null}

                {needsDiscreteData && discreteIndexRangeResult.indexRange ? (
                  <div className="lab-wave-meta">
                    <span>
                      Fₛ = {fsLabel} Hz · Tₛ = {tsLabel}
                    </span>
                    <span>
                      {formatSampleCountLabel(discreteIndexRangeResult.indexRange)}
                      {discreteIndexRangeResult.indexRange.sampleCount > 0
                        ? ` (n = ${discreteIndexRangeResult.indexRange.startIndex} to ${discreteIndexRangeResult.indexRange.endIndex})`
                        : ''}
                    </span>
                    <span>Window: {activeTimeRangeLabel}</span>
                    {isImpulse &&
                    discreteUnitSampleResult.data &&
                    !discreteUnitSampleResult.data.impulseInRange &&
                    discreteUnitSampleResult.data.indexRange.sampleCount > 0 ? (
                      <span className="lab-wave-meta-note">
                        n₀ = {discreteUnitSampleParameters.sampleIndex} is outside displayed range.
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </section>

              <TimeRangeControls
                timeRange={activeTimeRange}
                defaultTimeRange={activeDefaultTimeRange}
                onApply={handleTimeRangeApply}
                onReset={handleTimeRangeReset}
              />

              <section className="lab-understand-card" aria-labelledby="understand-signal-heading">
                <div className="lab-understand-header">
                  <h3 id="understand-signal-heading" className="lab-info-heading">
                    Understand This Signal
                  </h3>
                  {needsDiscreteData && samplingAnalysis ? (
                    <span className={`lab-status-badge is-${samplingAnalysis.assessment.status}`}>
                      {samplingAnalysis.assessment.status === 'above-nyquist'
                        ? 'Above Nyquist'
                        : samplingAnalysis.assessment.status === 'at-nyquist'
                          ? 'At Nyquist'
                          : samplingAnalysis.assessment.status === 'below-nyquist'
                            ? 'Aliasing Occurs'
                            : samplingAnalysis.assessment.status === 'not-band-limited'
                              ? 'Not Band-Limited'
                              : 'Unknown Bandwidth'}
                    </span>
                  ) : null}
                </div>

                {isImpulse && representationMode === 'discrete' ? (
                  <p className="lab-equation-display lab-understand-equation">
                    {discreteUnitSampleEq}
                  </p>
                ) : isImpulse && representationMode === 'compare' ? (
                  <p className="lab-equation-display lab-understand-equation">
                    Continuous: {activeSubstitutedEq} &nbsp;|&nbsp; Discrete: {discreteUnitSampleEq}
                  </p>
                ) : needsDiscreteData ? (
                  <p className="lab-equation-display lab-understand-equation">
                    x[n] = xc(n / {fsLabel}) &nbsp;·&nbsp; {activeSubstitutedEq}
                  </p>
                ) : (
                  <p className="lab-equation-display lab-understand-equation">
                    {activeSubstitutedEq}
                  </p>
                )}

                <div className="lab-understand-points">
                  {activeLearningContent.parameterEffects[0] ? (
                    <p className="lab-understand-text">
                      <strong>
                        {activeLearningContent.parameterEffects[0].name} (
                        {activeLearningContent.parameterEffects[0].symbol}):
                      </strong>{' '}
                      {activeLearningContent.parameterEffects[0].effect}
                    </p>
                  ) : null}
                  {activeLearningContent.observations[0] ? (
                    <p className="lab-understand-note">
                      {needsDiscreteData && samplingAnalysis
                        ? `Sampling (fN = ${formatFrequencyHz(samplingAnalysis.assessment.nyquistFrequencyHz)}): ${samplingAnalysis.assessment.explanation}`
                        : activeLearningContent.observations[0]}
                    </p>
                  ) : null}
                </div>
              </section>
            </div>

            <aside
              className="lab-side-col"
              aria-label="Signal parameter controls"
            >
              <div className="lab-controls-card">
                {isImpulse && representationMode === 'discrete' ? (
                  <DiscreteUnitSampleControls
                    parameters={discreteUnitSampleParameters}
                    onChange={setDiscreteUnitSampleParameters}
                    onReset={handleDiscreteUnitSampleReset}
                  />
                ) : isImpulse && representationMode === 'compare' ? (
                  <div className="lab-stacked-controls">
                    <NonPeriodicParameterControls
                      parameters={nonPeriodicParameters}
                      onChange={handleNonPeriodicParameterChange}
                      onReset={handleNonPeriodicReset}
                      isDefault={isNonPeriodicDefault}
                    />
                    <div className="lab-info-divider" aria-hidden="true" />
                    <DiscreteUnitSampleControls
                      parameters={discreteUnitSampleParameters}
                      onChange={setDiscreteUnitSampleParameters}
                      onReset={handleDiscreteUnitSampleReset}
                    />
                  </div>
                ) : activeFamily === 'periodic' ? (
                  <SignalParameterControls
                    parameters={periodicParameters}
                    onChange={handlePeriodicParameterChange}
                    onReset={handlePeriodicReset}
                    isDefault={isPeriodicDefault}
                  />
                ) : (
                  <NonPeriodicParameterControls
                    parameters={nonPeriodicParameters}
                    onChange={handleNonPeriodicParameterChange}
                    onReset={handleNonPeriodicReset}
                    isDefault={isNonPeriodicDefault}
                  />
                )}
              </div>
            </aside>
          </div>

          <CollapsibleSection
            title="Learn More"
            subtitle={
              needsDiscreteData
                ? 'Signal properties, landmarks, sampling & aliasing analysis, and theory notes'
                : 'Signal properties, key landmarks, general formula, and detailed learning notes'
            }
            className="lab-learn-more-section"
          >
            <div className="lab-collapsible-stack">
              {needsDiscreteData && samplingAnalysis ? (
                <AliasingAnalysisPanel analysis={samplingAnalysis} />
              ) : null}

              <div className="lab-collapsible-two-col">
                <section className="lab-properties-card" aria-labelledby="signal-properties-heading">
                  <h3 id="signal-properties-heading" className="lab-info-heading">
                    Signal Properties
                  </h3>
                  {activeFamily === 'periodic' ? (
                    periodicProperties.error || !periodicProperties.info ? (
                      <p className="lab-chart-state-detail">{periodicProperties.error}</p>
                    ) : (
                      <div className="lab-info-props">
                        <div className="lab-prop-item">
                          <span className="lab-prop-label">Signal Family</span>
                          <p className="lab-prop-value">Periodic</p>
                        </div>
                        <div className="lab-prop-item">
                          <span className="lab-prop-label">Waveform Type</span>
                          <p className="lab-prop-value">{periodicProperties.info.waveformLabel}</p>
                        </div>
                        <div className="lab-prop-item">
                          <span className="lab-prop-label">Signal Type</span>
                          <p className="lab-prop-value">{periodicProperties.info.signalType}</p>
                        </div>
                        <div className="lab-prop-item">
                          <span className="lab-prop-label">Continuity</span>
                          <p className="lab-prop-value">{periodicProperties.info.continuity}</p>
                        </div>
                        {periodicProperties.info.dutyCycleLabel ? (
                          <div className="lab-prop-item">
                            <span className="lab-prop-label">Duty Cycle</span>
                            <p className="lab-prop-value lab-prop-value-mono">
                              {periodicProperties.info.dutyCycleLabel}
                            </p>
                          </div>
                        ) : null}
                        <div className="lab-prop-item">
                          <span className="lab-prop-label">Fundamental Period</span>
                          <p className="lab-prop-value lab-prop-value-mono">
                            {periodicProperties.info.fundamentalPeriodLabel}
                          </p>
                        </div>
                        <div className="lab-prop-item">
                          <span className="lab-prop-label">General Form</span>
                          <p className="lab-prop-value lab-prop-value-mono">{activeGeneralEq}</p>
                        </div>
                        {needsDiscreteData ? (
                          <div className="lab-prop-item">
                            <span className="lab-prop-label">Sampling</span>
                            <p className="lab-prop-value lab-prop-value-mono">
                              Fₛ = {fsLabel} Hz · Tₛ = {tsLabel}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    )
                  ) : nonPeriodicProperties.error || !nonPeriodicProperties.info ? (
                    <p className="lab-chart-state-detail">{nonPeriodicProperties.error}</p>
                  ) : (
                    <div className="lab-info-props">
                      <div className="lab-prop-item">
                        <span className="lab-prop-label">Signal Family</span>
                        <p className="lab-prop-value">{nonPeriodicProperties.info.signalFamily}</p>
                      </div>
                      <div className="lab-prop-item">
                        <span className="lab-prop-label">Signal Type</span>
                        <p className="lab-prop-value">{nonPeriodicProperties.info.signalLabel}</p>
                      </div>
                      <div className="lab-prop-item">
                        <span className="lab-prop-label">Classification</span>
                        <p className="lab-prop-value">{nonPeriodicProperties.info.signalCategory}</p>
                      </div>
                      <div className="lab-prop-item">
                        <span className="lab-prop-label">Continuity</span>
                        <p className="lab-prop-value">{nonPeriodicProperties.info.continuity}</p>
                      </div>
                      <div className="lab-prop-item">
                        <span className="lab-prop-label">Fundamental Period</span>
                        <p className="lab-prop-value lab-prop-value-mono">
                          {nonPeriodicProperties.info.fundamentalPeriodLabel}
                        </p>
                      </div>
                      <div className="lab-prop-item">
                        <span className="lab-prop-label">Parameter Units</span>
                        <p className="lab-prop-value lab-prop-value-mono">
                          {nonPeriodicProperties.info.unitsSummary}
                        </p>
                      </div>
                      <div className="lab-prop-item">
                        <span className="lab-prop-label">General Form</span>
                        <p className="lab-prop-value lab-prop-value-mono">{activeGeneralEq}</p>
                      </div>
                      <div className="lab-prop-item">
                        <span className="lab-prop-label">Key Note</span>
                        <p className="lab-prop-note">
                          {isImpulse && representationMode === 'discrete'
                            ? 'Native discrete sequence x[n] = K δ[n − n₀]. Independent of continuous-time Dirac location t₀.'
                            : nonPeriodicProperties.info.specialNote}
                        </p>
                      </div>
                    </div>
                  )}
                </section>

                {activeLandmarks ? <SignalLandmarks summary={activeLandmarks} /> : null}
              </div>

              <div className="lab-collapsible-two-col">
                <SignalLearningPanel content={activeLearningContent} />
                {needsDiscreteData ? (
                  <div className="lab-collapsible-stack">
                    <SamplingTheoryPanel samplingFrequencyHz={samplingFrequency} />
                    <DiscreteTimeLearningPanel mode={representationMode} isImpulse={isImpulse} />
                  </div>
                ) : null}
              </div>
            </div>
          </CollapsibleSection>
            </div>
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
