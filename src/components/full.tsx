import React, { useMemo, useEffect, useState, useRef } from 'react';
import { sankey, sankeyLinkHorizontal } from 'd3-sankey';
import { Paper, Typography, Box, useTheme } from '@mui/material';
import Papa from 'papaparse';
import type { SankeyNode, SankeyLink } from 'd3-sankey';

const WIDTH = 800;
const HEIGHT = 400;
const MARGIN = { top: 20, right: 20, bottom: 20, left: 20 };

const COLORS: Record<string, string> = {
  "Democracy": "#4ac0de",        
  "Dictatorship": "#f87171",     
  "Colony/Territory": "#94a3b8", 
  "Other": "#fbbf24",            
  "Unknown": "#e2e8f0"
};

const DECADE_YEARS = [1950, 1975, 2000, 2020];

interface Node extends SankeyNode<object, object> {
  name: string;
  category: string;
  layer: number;
}

interface Link extends SankeyLink<object, object> {
  source: Node;
  target: Node;
  value: number;
}

interface RegimeSankeyChartProps {
  selectedCountry?: string | null;
  timelineYear?: number;
}

type ChartData = {
  nodes: Node[];
  links: any[];
};

const FullSankey: React.FC<RegimeSankeyChartProps> = ({ selectedCountry, timelineYear = 1950 }) => {
  const theme = useTheme();
  const [dynamicData, setDynamicData] = useState<ChartData | null>(null);
  const [allJourneys, setAllJourneys] = useState<Map<string, Map<number, string>>>(new Map());
  const [introProgress, setIntroProgress] = useState(1);
  const [introDone, setIntroDone] = useState(true);
  const [markerPosition, setMarkerPosition] = useState<{ x: number; y: number } | null>(null);
  const journeyPathRef = useRef<SVGPathElement | null>(null);

  // Load and process CSV data
  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await fetch('/data/clean1.csv');
        const text = await response.text();

        Papa.parse(text, {
          header: true,
          skipEmptyLines: true,
          complete: (results: any) => {
            const rows = results.data;
            const histories = new Map<string, Map<number, string>>();

            // Group regimes by country and decade
            rows.forEach((row: any) => {
              const year = parseInt(row.year);
              if (!DECADE_YEARS.includes(year)) return;

              const code = row.country_code;
              if (!code) return;

              const isDemocracy = String(row.is_democracy).toUpperCase() === 'TRUE';
              const isColony = String(row.is_colony).toUpperCase() === 'TRUE';

              let regime = 'Other';
              if (isColony) regime = 'Colony/Territory';
              else if (isDemocracy) regime = 'Democracy';
              else regime = 'Dictatorship';

              if (!histories.has(code)) histories.set(code, new Map());
              histories.get(code)!.set(year, regime);
            });

            // Build Nodes and Links
            const nodes: Node[] = [];
            const nodeIndex = new Map<string, number>();
            const linksMap = new Map<string, number>();

            const addNode = (year: number, category: string) => {
              const name = `${year} - ${category}`;
              if (!nodeIndex.has(name)) {
                nodeIndex.set(name, nodes.length);
                // Assign a fixed layer to prevent D3 from shifting new countries to column 0
                nodes.push({ name, category, layer: DECADE_YEARS.indexOf(year) } as Node);
              }
              return nodeIndex.get(name)!;
            };

            histories.forEach((history) => {
              for (let i = 0; i < DECADE_YEARS.length - 1; i++) {
                const y1 = DECADE_YEARS[i];
                const y2 = DECADE_YEARS[i + 1];
                
                const r1 = history.get(y1);
                const r2 = history.get(y2);

                if (r1 && r2) {
                  const sId = addNode(y1, r1);
                  const tId = addNode(y2, r2);
                  const key = `${sId}->${tId}`;
                  linksMap.set(key, (linksMap.get(key) || 0) + 1);
                }
              }
            });

            const links = Array.from(linksMap.entries()).map(([key, value]) => {
              const [source, target] = key.split('->').map(Number);
              return { source, target, value };
            });

            setAllJourneys(histories);
            setDynamicData({ nodes, links });
          }
        });
      } catch (err) {
        console.error("Error loading Sankey data:", err);
      }
    };

    loadData();
  }, []);

  // Compute Sankey Layout
  const { processedNodes, processedLinks } = useMemo(() => {
    if (!dynamicData) return { processedNodes: [], processedLinks: [] };

    const sankeyGenerator = sankey<Node, Link>()
      .nodeId((d: any) => d.index)
      .nodeWidth(20)
      .nodePadding(20)
      .extent([[MARGIN.left, MARGIN.top], [WIDTH - MARGIN.right, HEIGHT - MARGIN.bottom]])
      // Force nodes into absolute decade columns
      .nodeAlign((node: any) => node.layer); 

    const result = sankeyGenerator({
      nodes: JSON.parse(JSON.stringify(dynamicData.nodes)),
      links: JSON.parse(JSON.stringify(dynamicData.links))
    });

    return { processedNodes: result.nodes, processedLinks: result.links };
  }, [dynamicData]);

  // Compute selected country path
  const selectedJourneyPath = useMemo(() => {
    if (!selectedCountry || !allJourneys.has(selectedCountry) || processedNodes.length === 0) return null;

    const history = allJourneys.get(selectedCountry)!;
    const points: Array<{ x: number; y: number }> = [];

    DECADE_YEARS.forEach((year) => {
      const regime = history.get(year);
      if (!regime) return;

      const nodeName = `${year} - ${regime}`;
      const node = processedNodes.find((n: any) => n.name === nodeName);
      if (!node) return;

      points.push({
        x: ((node.x0 ?? 0) + (node.x1 ?? 0)) / 2,
        y: ((node.y0 ?? 0) + (node.y1 ?? 0)) / 2,
      });
    });

    if (points.length < 2) return null;

    let path = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i += 1) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const dx = p1.x - p0.x;
      path += ` C ${p0.x + dx * 0.5} ${p0.y}, ${p1.x - dx * 0.5} ${p1.y}, ${p1.x} ${p1.y}`;
    }

    return path;
  }, [selectedCountry, allJourneys, processedNodes]);

  // Intro Animation
  useEffect(() => {
    if (!selectedCountry || !selectedJourneyPath) {
      setIntroDone(true);
      setIntroProgress(1);
      return;
    }

    setIntroDone(false);
    setIntroProgress(0);

    const durationMs = 5200;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      setIntroProgress(progress);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setIntroDone(true);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [selectedCountry, selectedJourneyPath]);

  const sliderProgress = useMemo(() => {
    const clampedYear = Math.max(1950, Math.min(2020, timelineYear));
    return (clampedYear - 1950) / 70;
  }, [timelineYear]);

  const markerProgress = introDone ? sliderProgress : introProgress;

  useEffect(() => {
    if (!selectedJourneyPath || !journeyPathRef.current) {
      setMarkerPosition(null);
      return;
    }

    const pathEl = journeyPathRef.current;
    const totalLength = pathEl.getTotalLength();
    const point = pathEl.getPointAtLength(totalLength * markerProgress);
    setMarkerPosition({ x: point.x, y: point.y });
  }, [selectedJourneyPath, markerProgress]);

  if (!dynamicData) {
    return (
      <Paper elevation={3} sx={{ p: 4, display: 'flex', justifyContent: 'center', bgcolor: 'background.paper', borderRadius: 2}}>
        <Typography>Loading graph...</Typography>
      </Paper>
    );
  }

  return (
    <Paper elevation={3} sx={{ p: 4.4, display: 'flex', flexDirection: 'column', alignItems: 'center', bgcolor: 'background.paper', borderRadius: 2}}>
      <Typography variant="h5" component="h2" gutterBottom fontWeight="bold" color="text.primary">
        The Great Transformation (1950 - 2020)
      </Typography>
      
      <svg width={WIDTH} height={HEIGHT}>
        <defs>
          {processedLinks.map((link: any, i: number) => (
            <linearGradient
              key={i}
              id={`gradient-${i}`}
              gradientUnits="userSpaceOnUse"
              x1={link.source.x1}
              x2={link.target.x0}
            >
              <stop offset="0%" stopColor={COLORS[link.source.category]} />
              <stop offset="100%" stopColor={COLORS[link.target.category]} />
            </linearGradient>
          ))}
        </defs>

        {processedLinks.map((link: any, i: number) => (
          <path
            key={i}
            d={sankeyLinkHorizontal()(link) || undefined}
            fill="none"
            stroke={link.source.category === link.target.category 
                ? COLORS[link.source.category] 
                : `url(#gradient-${i})`
            }
            strokeOpacity={selectedCountry ? 0.15 : 0.5}
            strokeWidth={Math.max(1.5, link.width || 1)}
            style={{
              transition: 'stroke-opacity 0.3s, stroke-width 0.3s',
              cursor: 'pointer'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.strokeOpacity = "0.9"; }}
            onMouseLeave={(e) => { e.currentTarget.style.strokeOpacity = selectedCountry ? "0.15" : "0.5"; }}
          >
            <title>{`${link.source.name} → ${link.target.name}\n${link.value} Countries`}</title>
          </path>
        ))}

        {selectedCountry && selectedJourneyPath && (
          <g>
            <path
              ref={journeyPathRef}
              d={selectedJourneyPath}
              fill="none"
              stroke="#FFD700"
              strokeWidth={2}
              strokeOpacity="0.95"
              style={{
                pointerEvents: 'stroke',
                filter: 'drop-shadow(0 0 1px rgba(255, 215, 0, 0.45))',
              }}
            >
              <title>{`Selected journey: ${selectedCountry}`}</title>
            </path>

            {markerPosition && (
              <circle
                cx={markerPosition.x}
                cy={markerPosition.y}
                r={4}
                fill="#FFD700"
                stroke="#FFA500"
                strokeWidth={1.2}
                opacity={0.95}
                style={{ pointerEvents: 'none' }}
              >
                <title>
                  {introDone
                    ? `${selectedCountry} in ${timelineYear}`
                    : `Tracing ${selectedCountry}...`}
                </title>
              </circle>
            )}
          </g>
        )}

        {processedNodes.map((node: any, i: number) => (
          <g key={i}>
            <rect
              x={node.x0}
              y={node.y0}
              width={(node.x1 || 0) - (node.x0 || 0)}
              height={(node.y1 || 0) - (node.y0 || 0)}
              fill={COLORS[node.category]}
              stroke="#333"
              rx={2}
            >
              <title>{`${node.name}\n${node.value} Countries`}</title>
            </rect>
            
            {(node.y1 - node.y0) > 15 && (
              <text
                x={node.x0 < WIDTH / 2 ? node.x1 + 6 : node.x0 - 6}
                y={(node.y1 + node.y0) / 2}
                dy="0.35em"
                textAnchor={node.x0 < WIDTH / 2 ? "start" : "end"}
                fontSize="10px"
                fontWeight="600"
                fill={theme.palette.text.primary}
                style={{ pointerEvents: 'none' }}
              >
                {node.category}
              </text>
            )}
          </g>
        ))}
        
        {DECADE_YEARS.map((year, i) => {
           const xPos = MARGIN.left + (i * (WIDTH - MARGIN.left - MARGIN.right) / (DECADE_YEARS.length - 1 || 1)); 
           return (
             <text 
               key={year} 
               x={xPos} 
               y={15} 
               textAnchor="middle" 
               fontWeight="bold" 
               fill={theme.palette.text.secondary}
             >
               {year}
             </text>
           );
        })}
      </svg>
    </Paper>
  );
};

export default FullSankey;
