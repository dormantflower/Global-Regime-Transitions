import React, { useEffect, useState, useRef } from 'react';
import * as d3 from 'd3';
import { Paper, Typography, Box, useTheme } from '@mui/material';
import Papa from 'papaparse';

interface YearCount {
  year: number;
  male: number;
  female: number;
}

const StackedFemaleLeaderChart: React.FC = () => {
  const theme = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<YearCount[]>([]);
  const [tooltip, setTooltip] = useState<{ visible: boolean; x: number; y: number; content: string }>({
    visible: false, x: 0, y: 0, content: ''
  });

  const WIDTH = 400;
  const HEIGHT = 200;
  const MARGIN = { top: 20, right: 30, bottom: 20, left: 30 };

  useEffect(() => {
    const loadData = async () => {
      const response = await fetch('/data/clean1.csv');
      const text = await response.text();

      Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          // 1. Group data by year
          const yearGroups = d3.rollup(
            results.data as any[],
            (v) => {
              let femaleCount = 0;
              let maleCount = 0;
              
              v.forEach((d) => {
                // Check if leader is female
                if (d.is_female_president === 'TRUE' || d.is_female_monarch === 'TRUE') {
                  femaleCount += 1;
                } else {
                  // If not female and the row represents a country entry, count as male
                  maleCount += 1;
                }
              });

              return {
                male: maleCount,
                female: femaleCount,
              };
            },
            (d) => +d.year
          );

          // 2. Format into an array, filter 1950-2020, and sort
          const formattedData = Array.from(yearGroups, ([year, counts]) => ({
            year,
            ...counts,
          }))
          .filter((d) => !isNaN(d.year) && d.year >= 1950 && d.year <= 2020)
          .sort((a, b) => a.year - b.year);

          setData(formattedData);
        },
      });
    };
    loadData();
  }, []);

  // --- D3 Setup ---
  const stackGenerator = d3.stack<YearCount>().keys(['female', 'male']);
  const stackedSeries = data.length > 0 ? stackGenerator(data) : [];

  const xScale = d3.scaleBand<number>()
    .domain(data.map((d) => d.year))
    .range([MARGIN.left, WIDTH - MARGIN.right])
    .padding(0.2);

  const maxTotal = d3.max(data, (d) => d.male + d.female) || 200;
  
  const yScale = d3.scaleLinear()
    .domain([0, maxTotal])
    .nice()
    .range([HEIGHT - MARGIN.bottom, MARGIN.top]);

  const colorScale = d3.scaleOrdinal<string>()
    .domain(['male', 'female'])
    .range(['#428dd7', '#ca75da']); 

  return (
    <Paper elevation={2} sx={{ p: 2, bgcolor: 'background.paper', maxWidth:'500px' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Typography variant="h6" fontWeight="bold" gutterBottom>
            Global Leadership by Gender
          </Typography>
        
        {/* Legend */}
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: 14, height: 14, bgcolor: '#428dd7', borderRadius: '2px' }} />
            <Typography variant="caption">Male</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: 14, height: 14, bgcolor: '#ca75da', borderRadius: '2px' }} />
            <Typography variant="caption">Female</Typography>
          </Box>
        </Box>
      </Box>

      <Box ref={containerRef} sx={{ width: '100%', overflowX: 'auto' }}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{ width: '400px'}}>
          
          {/* X-axis */}
          <g transform={`translate(0,${HEIGHT - MARGIN.bottom})`}>
            <line x1={MARGIN.left} x2={WIDTH - MARGIN.right} stroke="currentColor" />
            {data.map((d, i) => {
              if (d.year % 10 === 0 || d.year === 2020) {
                return (
                  <g key={d.year} transform={`translate(${xScale(d.year)! + xScale.bandwidth() / 2},0)`}>
                    <line y2={5} stroke="currentColor" />
                    <text y={15} textAnchor="middle" fontSize="10px" fill="currentColor">
                      {d.year}
                    </text>
                  </g>
                );
              }
              return null;
            })}
          </g>

          {/* Y-axis */}
          <g transform={`translate(${MARGIN.left},0)`}>
            {yScale.ticks(5).map((tick) => (
              <g key={tick} transform={`translate(0,${yScale(tick)})`}>
                <line x1={0} x2={WIDTH - MARGIN.left - MARGIN.right} stroke="#e0e0e0" strokeDasharray="4" />
                <text x={-5} dy="0.32em" textAnchor="end" fontSize="10px" fill="currentColor">
                  {tick}
                </text>
              </g>
            ))}
          </g>

          {/* Stacked bars */}
          <g>
            {stackedSeries.map((series) => (
              <g key={series.key} fill={colorScale(series.key)}>
                {series.map((d) => (
                  <rect
                    key={`${series.key}-${d.data.year}`}
                    x={xScale(d.data.year)}
                    y={yScale(d[1])}
                    height={yScale(d[0]) - yScale(d[1])}
                    width={xScale.bandwidth()}
                    style={{transition: 'all 0.3s ease'}}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.opacity = '0.7'; 
                    }}
                    onMouseMove={(e) => {
                      setTooltip({
                        visible: true,
                        x: e.clientX,
                        y: e.clientY,
                        content: `Year: ${d.data.year}\n${series.key === 'male' ? 'Male' : 'Female'} Leaders: ${d.data[series.key as keyof YearCount]}`
                      });
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.opacity = '1'; 
                      setTooltip(prev => ({ ...prev, visible: false }));
                    }}
                  />
                ))}
              </g>
            ))}
          </g>
        </svg>

        {/* Tooltip */}
        {tooltip.visible && (
          <Box
            sx={{
              position: 'fixed',
              left: tooltip.x,
              top: tooltip.y,
              bgcolor: 'black',
              color: 'white',
              p: 1,
              borderRadius: 1,
              fontSize: '0.875rem',
              zIndex: 1000
            }}
          >
            {tooltip.content}
          </Box>
        )}
      </Box>
    </Paper>
  );
};

export default StackedFemaleLeaderChart;