import React, { useMemo } from 'react';
import * as d3 from 'd3';
import { Paper, Typography, Box, useTheme } from '@mui/material';
import Papa from 'papaparse';
import {theme} from '../theme';

interface RegimeRow {
  year: number;
  [key: string]: number;
}

const DISPLAY_CATEGORIES = [
  'Other',
  'Military dictatorship',
  'Civilian dictatorship',
  'Royal dictatorship',
  'Parliamentary democracy',
  'Presidential democracy',
  'Mixed democratic',
] as const;

type DisplayCategory = (typeof DISPLAY_CATEGORIES)[number];

const COLORS: Record<DisplayCategory, string> = {
  'Parliamentary democracy': theme.palette.custom.parliamentary,
  'Presidential democracy': theme.palette.custom.presidential,
  'Mixed democratic': theme.palette.custom.mixed,
  'Military dictatorship': theme.palette.custom.military,
  'Civilian dictatorship': theme.palette.custom.civilian,
  'Royal dictatorship': theme.palette.custom.royalDic,
  'Other': theme.palette.custom.other,
};

const AreaChart: React.FC = () => {
  const theme = useTheme();
  const [csvData, setCsvData] = React.useState<RegimeRow[]>([]);
  const [dataLoaded, setDataLoaded] = React.useState(false);
  const [hover, setHover] = React.useState<{
    x: number;
    y: number;
    year: number;
    category: DisplayCategory;
    value: number;
  } | null>(null);

  const WIDTH = 600;
  const HEIGHT = 320;
  const MARGIN = { top: 20, right: 30, bottom: 30, left: 60 };

  const normalizeCategory = (rawCategory: string): DisplayCategory => {
    const category = rawCategory.trim();

    if (category === 'Parliamentary democracy') return 'Parliamentary democracy';
    if (category === 'Presidential democracy') return 'Presidential democracy';
    if (category === 'Mixed democratic') return 'Mixed democratic';
    if (category === 'Military dictatorship') return 'Military dictatorship';
    if (category === 'Civilian dictatorship') return 'Civilian dictatorship';
    if (category.toLowerCase().startsWith('royal dictatorship')) return 'Royal dictatorship';

    return 'Other';
  };

  React.useEffect(() => {
    const loadData = async () => {
      try {
        const response = await fetch('/data/clean1.csv');
        const text = await response.text();

        Papa.parse(text, {
          complete: (results: any) => {
            const rows = results.data.slice(1);
            const yearMap: Record<number, RegimeRow> = {};

            for (let year = 1950; year <= 2020; year += 1) {
              yearMap[year] = { year };
              DISPLAY_CATEGORIES.forEach((cat) => {
                yearMap[year][cat] = 0;
              });
            }

            rows
              .filter((row: any[]) => row.length > 4 && row[0] && row[2])
              .forEach((row: any[]) => {
                const year = parseInt(row[2], 10);
                if (year < 1950 || year > 2020) return;

                const rawCategory = (row[4] || 'NA').toString();
                const category = normalizeCategory(rawCategory);
                yearMap[year][category] = (yearMap[year][category] || 0) + 1;
              });

            const sortedData = Object.values(yearMap).sort((a, b) => a.year - b.year);
            setCsvData(sortedData);
            setDataLoaded(true);
          },
          error: (error: any) => console.error('CSV parsing error:', error),
        });
      } catch (error) {
        console.error('Error loading CSV:', error);
      }
    };

    loadData();
  }, []);

  const chartContent = useMemo(() => {
    if (!csvData.length) return null;

    const xScale = d3
      .scaleLinear()
      .domain([d3.min(csvData, (d) => d.year) || 1950, d3.max(csvData, (d) => d.year) || 2020])
      .range([MARGIN.left, WIDTH - MARGIN.right]);

    const maxTotal =
      d3.max(csvData, (d) => DISPLAY_CATEGORIES.reduce((sum, cat) => sum + (d[cat] || 0), 0)) || 200;

    const yScale = d3
      .scaleLinear()
      .domain([0, maxTotal])
      .range([HEIGHT - MARGIN.bottom, MARGIN.top]);

    const stack = d3.stack<RegimeRow>().keys([...DISPLAY_CATEGORIES]);
    const stackedData = stack(csvData);

    const areaGenerator = d3
      .area<any>()
      .x((d) => xScale(d.data.year))
      .y0((d) => yScale(d[0]))
      .y1((d) => yScale(d[1]));

    const hoveredSeries = hover
      ? stackedData.find((series) => series.key === hover.category)
      : null;

    const years = csvData.map((d) => d.year);
    const bisectYear = d3.bisector((d: number) => d).left;

    return (
      <svg
        width="100%"
        height={HEIGHT}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(event) => {
          const rect = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
          const clientX = event.clientX - rect.left;
          const clientY = event.clientY - rect.top;
          const xInViewBox = (clientX / rect.width) * WIDTH;
          const yInViewBox = (clientY / rect.height) * HEIGHT;

          const rawYear = Math.round(xScale.invert(xInViewBox));
          const year = Math.max(1950, Math.min(2020, rawYear));
          const idx = Math.min(years.length - 1, Math.max(0, bisectYear(years, year)));

          const yValue = yScale.invert(yInViewBox);
          let matchedSeries: typeof stackedData[number] | null = null;

          for (const series of stackedData) {
            const pair = series[idx];
            const y0 = pair[0];
            const y1 = pair[1];
            if (yValue >= y0 && yValue <= y1) {
              matchedSeries = series;
              break;
            }
          }

          if (!matchedSeries) {
            setHover(null);
            return;
          }

          const category = matchedSeries.key as DisplayCategory;
          const pair = matchedSeries[idx];
          const value = pair[1] - pair[0];
          const xSnap = xScale(years[idx]);
          const ySnap = yScale(pair[1]);

          setHover({
            x: xSnap,
            y: ySnap,
            year: years[idx],
            category,
            value,
          });
        }}
      >
        <g opacity={0.1}>
          {yScale.ticks(5).map((tick) => (
            <line
              key={`grid-${tick}`}
              x1={MARGIN.left}
              x2={WIDTH - MARGIN.right}
              y1={yScale(tick)}
              y2={yScale(tick)}
              stroke="currentColor"
              strokeDasharray="4"
            />
          ))}
        </g>

        {stackedData.map((series, i) => {
          const isHovered = hover?.category === series.key;
          return (
            <path
              key={`area-${i}`}
              d={areaGenerator(series) || ''}
              fill={COLORS[series.key as DisplayCategory]}
              fillOpacity={hover ? (hover.category === series.key ? 0.9 : 0.25) : 0.78}
              stroke={isHovered ? "#5a5a5a" : "none"}
              strokeWidth={2}
              style={{ transition: 'fillOpacity 0.2s'}}
            >
            </path>

          )

        })}

        {hover && hoveredSeries && (
          <>
            <path
              d={areaGenerator(hoveredSeries) || ''}
              fill="none"
              stroke={COLORS[hover.category]}
              strokeWidth={2}
              opacity={0.9}
              pointerEvents="none"
            />
            <line
              x1={hover.x}
              x2={hover.x}
              y1={MARGIN.top}
              y2={HEIGHT - MARGIN.bottom}
              stroke={theme.palette.text.secondary}
              strokeDasharray="4"
              opacity={0.35}
              pointerEvents="none"
            />
            <circle
              cx={hover.x}
              cy={hover.y}
              r={3}
              fill={COLORS[hover.category]}
              stroke="#fff"
              strokeWidth={1}
              pointerEvents="none"
            />
          </>
        )}

        <rect
          x={MARGIN.left}
          y={MARGIN.top}
          width={WIDTH - MARGIN.left - MARGIN.right}
          height={HEIGHT - MARGIN.top - MARGIN.bottom}
          fill="transparent"
          pointerEvents="none"
        />

        <g transform={`translate(0, ${HEIGHT - MARGIN.bottom})`}>
          <line x1={MARGIN.left} x2={WIDTH - MARGIN.right} y1={0} y2={0} stroke="currentColor" />
          {xScale.ticks(8).map((tick) => (
            <g key={`x-tick-${tick}`} transform={`translate(${xScale(tick)}, 0)`}>
              <line y1={0} y2={5} stroke="currentColor" />
              <text y={16} textAnchor="middle" fontSize="12" fill={theme.palette.text.secondary}>
                {tick}
              </text>
            </g>
          ))}
        </g>

        <g transform={`translate(${MARGIN.left}, 0)`}>
          <line x1={0} x2={0} y1={MARGIN.top} y2={HEIGHT - MARGIN.bottom} stroke="currentColor" />
          {yScale.ticks(5).map((tick) => (
            <g key={`y-tick-${tick}`} transform={`translate(0, ${yScale(tick)})`}>
              <line x1={-5} x2={0} stroke="currentColor" />
              <text x={-8} textAnchor="end" dy="0.35em" fontSize="11" fill={theme.palette.text.secondary}>
                {tick}
              </text>
            </g>
          ))}
        </g>

        <text
          transform={`translate(15, ${HEIGHT / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize="12"
          fontWeight="bold"
          fill={theme.palette.text.primary}
        >
          Number of Countries
        </text>
      </svg>
    );
  }, [csvData, theme, hover]);

  if (!dataLoaded) {
    return (
      <Paper elevation={2} sx={{ p: 3, textAlign: 'center' }}>
        <Typography>Loading regime distribution data...</Typography>
      </Paper>
    );
  }

  return (
    <Paper elevation={2}
      sx={{ p: 3, display: 'flex', flexDirection: 'column', alignItems: 'center', bgcolor: 'background.paper', width: '800px', mx: 'auto' }}
    >
      <Typography variant="h5" fontWeight="bold" gutterBottom>
        Global Regime Distribution (1950-2020)
      </Typography>

      <Box sx={{ width: '100%', position: 'relative' }}>
        {chartContent}
        {hover && (
          <Box
            sx={{
              position: 'absolute',
              left: `min(calc(${(hover.x / WIDTH) * 100}% + 12px), calc(100% - 220px))`,
              top: `max(8px, calc(${(hover.y / HEIGHT) * 100}% - 24px))`,
              width: 210,
              bgcolor: 'background.paper',
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1,
              boxShadow: 3,
              p: 1,
              pointerEvents: 'none',
            }}
          >
            <Typography variant="caption" color="text.secondary">
              {hover.category}
            </Typography>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
              <Typography variant="caption">Year</Typography>
              <Typography variant="caption" color="text.secondary">
                {hover.year}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
              <Typography variant="caption">Count</Typography>
              <Typography variant="caption" color="text.secondary">
                {hover.value}
              </Typography>
            </Box>
          </Box>
        )}
      </Box>

      <Box
        sx={{
          mt: 3,
          width: '100%',
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', md: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' },
          gap: 1.2,
        }}
      >
        {DISPLAY_CATEGORIES.map((label) => (
          <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box sx={{ width: 14, height: 14, backgroundColor: COLORS[label], borderRadius: '2px', flexShrink: 0 }} />
            <Typography variant="caption">{label}</Typography>
          </Box>
        ))}
      </Box>
    </Paper>
  );
};

export default AreaChart;
