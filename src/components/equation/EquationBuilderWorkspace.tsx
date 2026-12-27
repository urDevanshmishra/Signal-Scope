import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { Play } from 'lucide-react';
import { useResizeObserver } from '../../hooks/useResizeObserver';
import {
  DEFAULT_EQUATION_POINT_COUNT,
  DEFAULT_EQUATION_TIME_RANGE,
  MAX_EQUATION_PLOT_POINTS,
  generateEquationPlotData,
} from '../../logic/equationPlotData';
import {
  MAX_EXPRESSION_LENGTH,
  analyzeExpression,
  parseExpression,
  type ExpressionError,
  type ParsedExpression,
} from '../../logic/expressionParser';
import type { TimeRange } from '../../logic/plotData';
import { formatTimeRangeLabel } from '../../utils/timeRange';
import { EquationWaveformChart } from '../charts/EquationWaveformChart';
import { TimeRangeControls } from '../controls/TimeRangeControls';
import { EquationOverview } from './EquationOverview';

export const EQUATION_EXAMPLES: readonly string[] = [
  '3sin(4πt + π/4) + 1',
  '2exp(-t)',
  't^2 + 3t + 1',
  'sinc(2t)',
];

export const INITIAL_EQUATION = EQUATION_EXAMPLES[0]!;

export function parseInitialEquationExpression(): ParsedExpression {
  const result = parseExpression(INITIAL_EQUATION);
  if (!result.ok) {
    throw new Error(`Failed to parse initial equation: ${result.error.message}`);
  }
  return result.expression;
}

export interface EquationBuilderWorkspaceProps {
  initialDraft: string;
  activeExpression: ParsedExpression;
  parseError: ExpressionError | null;
  timeRange: TimeRange;
  onDraftChange: (nextDraft: string) => void;
  onActiveExpressionChange: (nextExpression: ParsedExpression) => void;
  onParseErrorChange: (nextError: ExpressionError | null) => void;
  onTimeRangeChange: (nextRange: TimeRange) => void;
  onTimeRangeReset: () => void;
}

interface EquationInputCardProps {
  initialDraft: string;
  activeRawInput: string;
  parseError: ExpressionError | null;
  onDraftChange: (nextDraft: string) => void;
  onSubmitEquation: (rawEquation: string) => void;
  onClearParseError: () => void;
}

function EquationInputCard({
  initialDraft,
  activeRawInput,
  parseError,
  onDraftChange,
  onSubmitEquation,
  onClearParseError,
}: EquationInputCardProps) {
  const [inputDraft, setInputDraft] = useState<string>(() => initialDraft);

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmitEquation(inputDraft);
  };

  const handleSelectExample = (example: string) => {
    setInputDraft(example);
    onDraftChange(example);
    onSubmitEquation(example);
  };

  return (
    <section className="lab-eq-input-card" aria-labelledby="eq-builder-heading">
      <div className="lab-eq-header">
        <h2 id="eq-builder-heading" className="lab-eq-title">
          Equation to Waveform
        </h2>
        <p className="lab-wave-description">
          Enter a mathematical expression in terms of <code>t</code> and generate its waveform.
        </p>
      </div>

      <form className="lab-eq-form" onSubmit={handleFormSubmit} noValidate>
        <div className="lab-eq-input-row">
          <label htmlFor="equation-expression-input" className="lab-eq-sr-only">
            Mathematical expression in terms of t
          </label>
          <input
            id="equation-expression-input"
            type="text"
            className={`lab-eq-input${parseError ? ' is-invalid' : ''}`}
            value={inputDraft}
            maxLength={MAX_EXPRESSION_LENGTH}
            placeholder="e.g. 3sin(4πt + π/4) + 1"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={parseError !== null}
            aria-describedby={parseError ? 'equation-parse-error' : 'equation-syntax-hint'}
            onChange={(event) => {
              const nextValue = event.target.value;
              setInputDraft(nextValue);
              onDraftChange(nextValue);
              if (parseError) {
                onClearParseError();
              }
            }}
          />
          <button type="submit" className="lab-eq-submit-btn">
            <Play size={15} strokeWidth={2.2} aria-hidden="true" />
            <span>Generate Waveform</span>
          </button>
        </div>

        {parseError ? (
          <p id="equation-parse-error" className="lab-validation-error" role="alert">
            {parseError.message}
            {parseError.position !== null ? ' Showing previous valid waveform.' : ''}
          </p>
        ) : (
          <p
            id="equation-syntax-hint"
            className="lab-eq-syntax-caption"
            title="Variable: t · Constants: pi, π, e · Functions: sin, cos, tan, exp, log (base 10), ln (base e), sqrt, abs, sinc"
          >
            Supported functions: sin, cos, exp, log, sqrt, sinc… (also tan, ln, abs · variable t · constants π, e)
          </p>
        )}
      </form>

      <div className="lab-eq-examples" role="group" aria-label="Example equations">
        <span className="lab-selector-label">Examples:</span>
        <div className="lab-eq-example-list">
          {EQUATION_EXAMPLES.map((example) => {
            const isActive = activeRawInput.trim() === example;
            return (
              <button
                key={example}
                type="button"
                className={`lab-eq-example-btn${isActive ? ' is-active' : ''}`}
                aria-pressed={isActive}
                onClick={() => handleSelectExample(example)}
              >
                {example}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function EquationBuilderWorkspace({
  initialDraft,
  activeExpression,
  parseError,
  timeRange,
  onDraftChange,
  onActiveExpressionChange,
  onParseErrorChange,
  onTimeRangeChange,
  onTimeRangeReset,
}: EquationBuilderWorkspaceProps) {
  const { ref: plotContainerRef, width: plotWidthPx } = useResizeObserver<HTMLDivElement>();
  const isCompactChart = plotWidthPx > 0 && plotWidthPx < 460;

  const handleSubmitEquation = useCallback(
    (rawEquation: string) => {
      const result = parseExpression(rawEquation);
      if (!result.ok) {
        // Preserve the previous valid waveform until a new valid expression parses.
        onParseErrorChange(result.error);
        return;
      }
      onParseErrorChange(null);
      onActiveExpressionChange(result.expression);
    },
    [onActiveExpressionChange, onParseErrorChange],
  );

  const handleClearParseError = useCallback(() => {
    onParseErrorChange(null);
  }, [onParseErrorChange]);

  const targetPointCount = useMemo(() => {
    if (plotWidthPx <= 0) {
      return DEFAULT_EQUATION_POINT_COUNT;
    }
    const widthTarget = Math.ceil(plotWidthPx * 1.5);
    return Math.min(
      MAX_EQUATION_PLOT_POINTS,
      Math.max(DEFAULT_EQUATION_POINT_COUNT, widthTarget),
    );
  }, [plotWidthPx]);

  const plotData = useMemo(() => {
    try {
      return {
        data: generateEquationPlotData(activeExpression, timeRange, targetPointCount),
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Unable to generate waveform.',
      };
    }
  }, [activeExpression, timeRange, targetPointCount]);

  const analysis = useMemo(() => analyzeExpression(activeExpression), [activeExpression]);

  const displayedLabel = activeExpression.lhsLabel
    ? `${activeExpression.lhsLabel} = ${activeExpression.normalizedExpression}`
    : `x(t) = ${activeExpression.normalizedExpression}`;
  const timeRangeLabel = formatTimeRangeLabel(timeRange);

  return (
    <div className="lab-eq-workspace">
      <EquationInputCard
        initialDraft={initialDraft}
        activeRawInput={activeExpression.rawInput}
        parseError={parseError}
        onDraftChange={onDraftChange}
        onSubmitEquation={handleSubmitEquation}
        onClearParseError={handleClearParseError}
      />

      <div className="lab-eq-main-grid">
        <div className="lab-main-col">
          <section className="lab-wave-card" aria-labelledby="eq-chart-heading">
            <div className="lab-wave-header">
              <div className="lab-wave-heading-group">
                <p className="lab-wave-kicker">CONTINUOUS-TIME EQUATION PLOT</p>
                <h3 id="eq-chart-heading" className="lab-wave-title lab-prop-value-mono">
                  {displayedLabel}
                </h3>
              </div>
            </div>

            <div ref={plotContainerRef} className="lab-chart-viewport lab-eq-chart-viewport">
              {plotData.error || !plotData.data ? (
                <div className="lab-chart-state lab-chart-state-error" role="alert">
                  <p>Could not plot equation waveform.</p>
                  <p className="lab-chart-state-detail">{plotData.error}</p>
                </div>
              ) : (
                <EquationWaveformChart
                  plotData={plotData.data}
                  expressionLabel={displayedLabel}
                  ariaLabel={`Waveform plot of ${displayedLabel} from ${timeRangeLabel}`}
                  isCompact={isCompactChart}
                />
              )}
            </div>

            {plotData.data ? (
              <div className="lab-wave-meta">
                <span>
                  Samples: {plotData.data.validPointCount.toLocaleString()} valid
                  {plotData.data.invalidPointCount > 0
                    ? ` · ${plotData.data.invalidPointCount.toLocaleString()} undefined (gaps)`
                    : ''}
                </span>
                <span>Window: {timeRangeLabel}</span>
                {plotData.data.hasSingularities ? (
                  <span className="lab-wave-meta-note">
                    {plotData.data.singularityCount.toLocaleString()}{' '}
                    {plotData.data.singularityCount === 1
                      ? 'pole/asymptote'
                      : 'poles/asymptotes'}{' '}
                    detected (gaps shown{plotData.data.singularityLimitReached ? '; limit reached' : ''}).
                  </span>
                ) : null}
                {plotData.data.resolutionLimited ? (
                  <span className="lab-wave-meta-note">
                    Resolution capped at {MAX_EQUATION_PLOT_POINTS.toLocaleString()} points.
                  </span>
                ) : null}
              </div>
            ) : null}
          </section>

          <TimeRangeControls
            timeRange={timeRange}
            defaultTimeRange={DEFAULT_EQUATION_TIME_RANGE}
            onApply={onTimeRangeChange}
            onReset={onTimeRangeReset}
          />
        </div>

        <aside className="lab-side-col" aria-label="Equation overview and properties">
          <EquationOverview analysis={analysis} />
        </aside>
      </div>
    </div>
  );
}
