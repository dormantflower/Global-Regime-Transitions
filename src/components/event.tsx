import React, { useEffect, useState, useRef } from 'react';
import * as d3 from 'd3';
import { Box, Typography, Paper, useTheme } from '@mui/material';
import Papa from 'papaparse';

interface LeaderTimelineProps {
  countryCode: string;
}

interface PoliticalEvent {
  year: number;
  type: 'Constitution' | 'PostponedElection' | 'Alternation';
  desc: string;
}

interface LeaderData {
  name: string;
  startYear: number;
  endYear: number;
  regime: string;
  events: PoliticalEvent[];
}

const EventLeaderTimeline: React.FC<LeaderTimelineProps> = ({ countryCode }) => {
  const theme = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<LeaderData[]>([]);
  const [countryName, setCountryName] = useState("");
  
  // Custom tooltip state for better UX
  const [tooltip, setTooltip] = useState<{ visible: boolean; x: number; y: number; content: string }>({
    visible: false, x: 0, y: 0, content: ''
  });

  const WIDTH = 600;
  const ROW_HEIGHT = 40; 
  const MARGIN = { top: 30, right: 30, bottom: 40, left: 160 };

  useEffect(() => {
    const loadData = async () => {
      const response = await fetch('/data/clean1.csv');
      const text = await response.text();

      Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const rows = (results.data as any[]).filter((d) => d.country_code === countryCode);
          if (rows.length === 0) return;
          
          setCountryName(rows[0].country_name);

          const leadersMap = new Map<string, LeaderData>();
          const isTrue = (val: any) => String(val).toUpperCase() === 'TRUE';

          rows.forEach((row) => {
            const year = parseInt(row.year);
            if (isNaN(year)) return;
            const isColony = isTrue(row.is_colony);

            // Extract leader name (Priority: President > Monarch > Colony > Unknown)
            let leaderName = row.president_name ? row.president_name : 
                             (row.monarch_name ? row.monarch_name : 
                             (isTrue(row.is_colony) ? `Colony of ${row.colony_of || 'Unknown'}` : 'Interim/Unknown'));
            
            // Truncate excessively long names
            if (leaderName.length > 25) leaderName = leaderName.substring(0, 22) + "...";

            const actualRegime = isColony ? 'Colony' : (row.regime_category || 'Unknown');

            if (!leadersMap.has(leaderName)) {
              leadersMap.set(leaderName, {
                name: leaderName,
                startYear: year,
                endYear: year,
                regime: actualRegime || 'Unknown',
                events: []
              });
            } else {
              const lData = leadersMap.get(leaderName)!;
              lData.endYear = Math.max(lData.endYear, year);
              
              if (actualRegime !== 'Unknown') lData.regime = actualRegime;
            }

            // --- Collect Historical Events ---
            const currentLeaderData = leadersMap.get(leaderName)!;

            // 1. New Constitution
            if (isTrue(row.has_new_constitution)) {
              currentLeaderData.events.push({
                year: year,
                type: 'Constitution',
                desc: 'New Constitution Enacted'
              });
            }

            // 2. Postponed Election
            if (isTrue(row.has_postponed_election)) {
              currentLeaderData.events.push({
                year: year,
                type: 'PostponedElection',
                desc: 'Election Postponed / Canceled'
              });
            }
        });
          // Convert to array and sort by start year
          const sortedLeaders = Array.from(leadersMap.values()).sort((a, b) => a.startYear - b.startYear);
          setData(sortedLeaders);
        }
    });
    };
    loadData();
  }, [countryCode]);

  if (data.length === 0) return <Typography>Select a country to view leader timeline...</Typography>;

  const HEIGHT = Math.max(200, data.length * ROW_HEIGHT + MARGIN.top + MARGIN.bottom);

  const minYear = d3.min(data, d => d.startYear) || 1950;
  const maxYear = d3.max(data, d => d.endYear) || 2020;
  
  const xScale = d3.scaleLinear()
    .domain([minYear, maxYear])
    .range([MARGIN.left, WIDTH - MARGIN.right]);

  const yScale = d3.scaleBand()
    .domain(data.map(d => d.name))
    .range([MARGIN.top, HEIGHT - MARGIN.bottom])
    .padding(0.4);

  // Global color mapping
  const getBarColor = (regime: string) => {
    const r = regime.toLowerCase();
    if (r.includes('democracy')) return '#4ac0de';
    if (r.includes('military')) return '#b91c1c';  
    if (r.includes('dictatorship') || r.includes('communist') || r.includes('royal')) return '#f87171';
    if (r.includes('colony')) return '#94a3b8';
    return '#fbbf24'; 
  };

  return (
    <Paper elevation={3} sx={{ p: 3, borderRadius: 2, bgcolor: 'background.paper', overflowX: 'auto', position: 'relative' }}>
      <Typography variant="h6" fontWeight="bold" gutterBottom>
        Leadership & Events: {countryName}
      </Typography>
      
      {/* Legend */}
      <Box display="flex" gap={3} mb={2} pl={2}>
        <Box display="flex" alignItems="center" gap={1}>
          <svg width={12} height={12}><path d="M6,0 L12,6 L6,12 L0,6 Z" fill="#eab308"/></svg>
          <Typography variant="caption">New Constitution</Typography>
        </Box>
        <Box display="flex" alignItems="center" gap={1}>
          <svg width={12} height={12}>
            <path d="M2,2 L10,10 M10,2 L2,10" stroke="#ef4444" strokeWidth="3" />
          </svg>
          <Typography variant="caption">Postponed Election</Typography>
        </Box>
      </Box>

      <Box ref={containerRef} sx={{ width: '100%', overflowX: 'auto' }}>
        <svg width={WIDTH} height={HEIGHT} style={{ minWidth: WIDTH }}>
          <g>
            {/* X Axis (Years) */}
            <g transform={`translate(0, ${HEIGHT - MARGIN.bottom})`}>
              <line x1={MARGIN.left} x2={WIDTH - MARGIN.right} stroke="#ccc" />
              {xScale.ticks(8).map(tick => (
                <g key={tick} transform={`translate(${xScale(tick)}, 0)`}>
                  <line y2={5} stroke="#ccc" />
                  <text y={15} textAnchor="middle" fontSize="10px" fill="#666">{tick}</text>
                </g>
              ))}
            </g>

            {/* Leaders & Events */}
            {data.map((d, i) => {
              const xStart = xScale(d.startYear);
              const xEnd = xScale(d.endYear);
              const width = Math.max(xEnd - xStart, 4); 
              const yPos = yScale(d.name)!;
              const barHeight = yScale.bandwidth();

              return (
                <g key={`${d.name}-${i}`}>
                  {/* Leader Name (Left Aligned) */}
                  <text
                    x={MARGIN.left - 10}
                    y={yPos + barHeight / 2}
                    dy="0.32em"
                    textAnchor="end"
                    fontSize="11px"
                    fontWeight="normal"
                    fill={theme.palette.text.primary}
                  >
                    {d.name}
                  </text>
                  
                  {/* Tenure Bar */}
                  <rect
                    x={xStart}
                    y={yPos}
                    width={width}
                    height={barHeight}
                    fill={getBarColor(d.regime)}
                    rx={4}
                    opacity={0.85}
                    style={{ transition: 'opacity 0.2s ease', cursor: 'pointer' }}
                    onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; }}
                    onMouseLeave={(e) => { 
                      e.currentTarget.style.opacity = '0.85'; 
                      setTooltip(prev => ({ ...prev, visible: false }));
                    }}
                    onMouseMove={(e) => {
                      setTooltip({
                        visible: true,
                        x: e.clientX,
                        y: e.clientY,
                        content: `Leader: ${d.name}\nPeriod: ${d.startYear} - ${d.endYear} (${d.endYear - d.startYear} yrs)\nRegime: ${d.regime}`
                      });
                    }}
                  />

                  {/* Event Markers */}
                  {d.events.map((event, idx) => {
                    const eventX = xScale(event.year);
                    return (
                      <g 
                        key={`event-${idx}`} 
                        transform={`translate(${eventX}, ${yPos + barHeight / 2})`}
                        style={{ cursor: 'help' }}
                        onMouseLeave={() => setTooltip(prev => ({ ...prev, visible: false }))}
                        onMouseMove={(e) => {
                          setTooltip({
                            visible: true,
                            x: e.clientX,
                            y: e.clientY,
                            content: `Year: ${event.year}\nEvent: ${event.desc}`
                          });
                        }}
                      >
                        {event.type === 'Constitution' && (
                          <path d="M0,-6 L6,0 L0,6 L-6,0 Z" fill="#eab308" stroke="#fff" strokeWidth={1} />
                        )}
                        {event.type === 'PostponedElection' && (
                          <path d="M-4,-4 L4,4 M4,-4 L-4,4" stroke="#ef4444" strokeWidth={2} />
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </g>
        </svg>

        {/* Dynamic Tooltip */}
        {tooltip.visible && (
          <Box
            sx={{
              position: 'fixed',
              left: tooltip.x + 15,
              top: tooltip.y + 15,
              bgcolor: 'rgba(0, 0, 0, 0.85)',
              color: 'white',
              p: 1.5,
              borderRadius: 1,
              fontSize: '0.75rem',
              zIndex: 9999,
              pointerEvents: 'none',
              whiteSpace: 'pre-line',
              boxShadow: 3
            }}
          >
            {tooltip.content}
          </Box>
        )}
      </Box>
    </Paper>
  );
};

export default EventLeaderTimeline;