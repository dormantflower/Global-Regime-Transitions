import React, { useMemo, useEffect, useState } from 'react';
import { sankey, sankeyLinkHorizontal } from 'd3-sankey';
import { Paper, Typography, Box, useTheme } from '@mui/material';
import Papa from 'papaparse';

// --- CONFIGURATION ---
const WIDTH = 1000;
const HEIGHT = 400; // Adjusted for better screen fit
const MARGIN = { top: 40, right: 20, bottom: 20, left: 20 };

const COLORS: Record<string, string> = {
  "Dem_Parl": "#2563eb",
  "Dem_Pres": "#4c9bfcf5",
  "Dem_Mixed": "#41c6fff0",
  "Dictatorship_Mil": "#b91c1c",
  "Dictatorship_Civ": "#ef4444",
  "Dictatorship_Royal": "#f87171",
  "Democracy": "#4ac0de",
  "Dictatorship": "#f87171",
  "Communist": "#7f1d1d",
  "Colony_UK": "#60a5fa",
  "Colony_FR": "#a78bfa",
  "Colony_Other": "#94a3b8",
  "Other": "#fbbf24",
  "SelfCoup": "#1e293b",
  "Coup": "#64748b",
  "Country": "#e2e8f0" 
};

// Define macro-categories that can be clicked to expand/collapse countries.
// const EXPANDABLE_LEVEL1_NODES = [
//   "British Colony", "French Colony", "Other Colony", 
//   "Communist Regime", "Military Dict.", "Civilian Dict.", "Democracy", 
//   "Democracy Breakdown"
// ];

interface StorySankeyProps {
  scenario: 'origin' | 'dawn' | 'betrayal';
  highlightedCountry?: string | null;
}

type SankeyDataset = {
  nodes: { name: string; category: string; level: number }[];
  links: { source: number; target: number; value: number }[];
  title: string;
  desc: string;
};

const Story: React.FC<StorySankeyProps> = ({ scenario, highlightedCountry }) => {
  const theme = useTheme();
  const [dynamicData, setDynamicData] = useState<SankeyDataset | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  
  // State to track which macro-node is expanded to show specific countries
  const [expandedMacroNode, setExpandedMacroNode] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{ visible: boolean; x: number; y: number; content: string }>({
    visible: false, x: 0, y: 0, content: ''
  });
  const SCENARIO_EXPANDABLES: Record<string, string[]> = {
    origin: ["British Colony", "French Colony", "Other Colony"],
    dawn: ["Communist Regime", "Military Dict.", "Civilian Dict.", "Democracy"],
    betrayal: ["Democracy Breakdown"]
  };

  useEffect(() => {
    setIsLoading(true);
    setExpandedMacroNode(null); 
    const loadData = async () => {
      try {
        const response = await fetch('/data/clean1.csv');
        const text = await response.text();

        Papa.parse(text, {
          header: true,
          skipEmptyLines: true,
          complete: (results: any) => {
            const rows = results.data;
            const nodes: { name: string; category: string, level: number }[] = [];
            const nodeIndex = new Map<string, number>();
            const linksMap = new Map<string, number>();

            // Helper to add nodes without duplicates
            const addNode = (name: string, category: string, level: number) => {
              if (!nodeIndex.has(name)) {
                nodeIndex.set(name, nodes.length);
                nodes.push({ name, category, level });
              }
              return nodeIndex.get(name)!;
            };

            // Helper to aggregate links
            const addLink = (source: number, target: number, value = 1) => {
              const key = `${source}->${target}`;
              linksMap.set(key, (linksMap.get(key) || 0) + value);
            };

            // Group data by country
            const byCountry = new Map<string, any[]>();
            rows.forEach((row: any) => {
              const code = row.country_code;
              if (!code) return;
              if (!byCountry.has(code)) byCountry.set(code, []);
              byCountry.get(code)!.push(row);
            });

            // Helper to safely check truthy string values regardless of capitalization
            const isTrue = (val: any) => String(val).toUpperCase() === 'TRUE';

            // --- SCENARIO 1 (1950 - 1975) ---
            if (scenario === 'origin') {
              for (const [code, records] of byCountry.entries()) {
                const r1950 = records.find(r => parseInt(r.year) === 1950 || parseInt(r.year) === 1960); 
                const r1975 = records.find(r => parseInt(r.year) === 1975);
                
                if (!r1950 || !r1975 || !isTrue(r1950.is_colony)) continue;

                const countryName = r1950.country_name;
                const cleanPower = r1950.clean_colony_power || 'Other';
                const l1Name = `${cleanPower} Colony`;
                
                const isDem = isTrue(r1975.is_democracy);
                const isColonyStill = isTrue(r1975.is_colony);
                const regimeStr = (r1975.regime_category || '').toLowerCase();

                let l2Name = 'Other/Unstable';
                let l3Name = 'Other/Unstable';
                let l3Cat = 'Other';

                if (isColonyStill) {
                  
                  l2Name = 'Colony still';
                  l3Name = 'Colony still 1975';
                } else {
                  l2Name = isDem ? 'Democracy' : 'Dictatorship';
                  
                  if (regimeStr.includes('parliamentary')) { l3Name = 'Parliamentary Dem.'; l3Cat = 'Dem_Parl'; }
                  else if (regimeStr.includes('presidential')) { l3Name = 'Presidential Dem.'; l3Cat = 'Dem_Pres'; }
                  else if (regimeStr.includes('mixed dem')) { l3Name = 'Mixed Dem.'; l3Cat = 'Dem_Mixed'; }
                  else if (regimeStr.includes('military')) { l3Name = 'Military Dict.'; l3Cat = 'Dictatorship_Mil'; }
                  else if (regimeStr.includes('civilian')) { l3Name = 'Civilian Dict.'; l3Cat = 'Dictatorship_Civ'; }
                  else if (regimeStr.includes('royal')) { l3Name = 'Royal Dict.'; l3Cat = 'Dictatorship_Royal'; }
                  else { l3Name = 'Other Regime'; l3Cat = 'Other'; }
                }

                const l2Cat = l2Name === 'Democracy' ? 'Democracy' : (l2Name === 'Dictatorship' ? 'Dictatorship' : 'Other');
                
                const l0Idx = addNode(countryName, 'Country', 0);
                const l1Idx = addNode(l1Name, l1Name === 'British Colony' ? 'Colony_UK' : l1Name === 'French Colony' ? 'Colony_FR' : 'Colony_Other', 1);
                const l2Idx = addNode(l2Name, l2Cat, 2);
                const l3Idx = addNode(l3Name, l3Cat, 3);

                addLink(l0Idx, l1Idx, 1);
                addLink(l1Idx, l2Idx, 1);
                addLink(l2Idx, l3Idx, 1);
              }
              setDynamicData({
                nodes, 
                links: Array.from(linksMap.entries()).map(([k, v]) => ({ source: parseInt(k.split('->')[0]), target: parseInt(k.split('->')[1]), value: v })),
                title: "1. Decolonization (1950-1975)",
                desc: "Colonies flowed heavily into dictatorship upon independence."
              });
            }

            // --- SCENARIO 2 (1980 - 2000) ---
            else if (scenario === 'dawn') {
              for (const [code, records] of byCountry.entries()) {
                const r1980 = records.find(r => parseInt(r.year) === 1980);
                const r2000 = records.find(r => parseInt(r.year) === 2000);
                if (!r1980 || !r2000 || isTrue(r1980.is_colony)) continue;

                let l1Name = 'Democracy';
                let l1Cat = 'Democracy';
                if (!isTrue(r1980.is_democracy)) {
                  const regimeStr = (r1980.regime_category || '').toLowerCase();
                  if (isTrue(r1980.is_communist)) { l1Name = 'Communist Regime'; l1Cat = 'Communist'; }
                  else if (regimeStr.includes('military')) { l1Name = 'Military Dict.'; l1Cat = 'Dictatorship_Mil'; }
                  else { l1Name = 'Civilian Dict.'; l1Cat = 'Dictatorship_Civ'; }
                }

                const isDem2000 = isTrue(r2000.is_democracy);
                const l2Name = isDem2000 ? 'Democracy (2000)' : 'Dictatorship (2000)';
                let l3Name = 'Entrenched Dict.';
                if (isDem2000) {
                  l3Name = isTrue(r2000.is_presidential) ? 'Presidential Dem.' : 'Parliamentary Dem.';
                }

                const l0Idx = addNode(r1980.country_name, 'Country', 0);
                const l1Idx = addNode(l1Name, l1Cat, 1);
                const l2Idx = addNode(l2Name, isDem2000 ? 'Democracy' : 'Dictatorship', 2);
                const l3Idx = addNode(l3Name, isDem2000 ? 'Democracy' : 'Dictatorship', 3);

                addLink(l0Idx, l1Idx, 1);
                addLink(l1Idx, l2Idx, 1);
                addLink(l2Idx, l3Idx, 1);
              }
              setDynamicData({
                nodes, 
                links: Array.from(linksMap.entries()).map(([k, v]) => ({ source: parseInt(k.split('->')[0]), target: parseInt(k.split('->')[1]), value: v })),
                title: "2. Wave of Democratization (1980-2000)",
                desc: "The massive shift from Dictatorships to Democracies."
              });
            }

            // --- SCENARIO 3 (2000 - 2020) ---
            else if (scenario === 'betrayal') {
              for (const [code, records] of byCountry.entries()) {
                const r2000 = records.find(r => parseInt(r.year) === 2000);
                const r2020 = records.find(r => parseInt(r.year) === 2020 || parseInt(r.year) === 2019);
                if (!r2000 || !isTrue(r2000.is_democracy) || !r2020) continue;

                const periodRecords = records.filter(r => parseInt(r.year) > 2000 && parseInt(r.year) <= 2020);
                const breakdownYear = periodRecords.find(r => String(r.is_democracy).toUpperCase() === 'FALSE');
                
                if (!breakdownYear) continue; 

                const leader2000 = r2000.president_name || r2000.monarch_name || '';
                const leaderBreakdown = breakdownYear.president_name || breakdownYear.monarch_name || '';
                
                const l1Name = 'Democracy Breakdown';
                const isSelfCoup = leader2000 === leaderBreakdown && leader2000 !== '';
                const l2Name = isSelfCoup ? 'Self-Coup (Leader Kept)' : 'Standard Coup (Leader Removed)';
                const l2Cat = isSelfCoup ? 'SelfCoup' : 'Coup';
                const l3Name = isTrue(r2020.is_democracy) ? 'Restored Democracy' : 'Remained Dictatorship';

                const l0Idx = addNode(r2000.country_name, 'Country', 0);
                const l1Idx = addNode(l1Name, 'Democracy', 1);
                const l2Idx = addNode(l2Name, l2Cat, 2);
                const l3Idx = addNode(l3Name, isTrue(r2020.is_democracy) ? 'Democracy' : 'Dictatorship', 3);

                addLink(l0Idx, l1Idx, 1);
                addLink(l1Idx, l2Idx, 1);
                addLink(l2Idx, l3Idx, 1);
              }
              setDynamicData({
                nodes, 
                links: Array.from(linksMap.entries()).map(([k, v]) => ({ source: parseInt(k.split('->')[0]), target: parseInt(k.split('->')[1]), value: v })),
                title: "3. Democracy Backslide (2000-2020)",
                desc: "Democracies that broke down in the 21st century."
              });
            }

            setIsLoading(false);
          }
        });
      } catch (err) {
        console.error("Error loading CSV:", err);
        setIsLoading(false);
      }
    };

    loadData();
  }, [scenario]);

  // --- D3 SANKEY COMPUTATION (Dynamic Filtering & Centering) ---
  const { processedNodes, processedLinks, DYNAMIC_HEIGHT } = useMemo(() => {
    if (!dynamicData) return { processedNodes: [], processedLinks: [], DYNAMIC_HEIGHT: HEIGHT };
    
    // Assign string IDs to nodes and map links to use string IDs
    const allNodes = dynamicData.nodes.map(n => ({ ...n, id: n.name }));
    const allLinks = dynamicData.links.map(l => ({
      source: dynamicData.nodes[l.source].name,
      target: dynamicData.nodes[l.target].name,
      value: l.value
    }));
    const currentExpandables = SCENARIO_EXPANDABLES[scenario] || [];

    // Filter out collapsed countries BEFORE passing to D3
    let activeLinks = allLinks.filter(l => {
      const sourceNode = allNodes.find(n => n.id === l.source);
      if (sourceNode?.category === 'Country' && currentExpandables.includes(l.target)) {
        return l.target === expandedMacroNode;
      }
      return true; 
    });

    // Only keep nodes that are actually used in the active links
    const activeLinkSources = new Set(activeLinks.map(l => l.source));
    const activeNodes = allNodes.filter(n => n.category !== 'Country' || activeLinkSources.has(n.id));
    
    // calculate how many nodes are in each column (level) to determine dynamic height and spacing
    const levelCounts = new Map<number, number>();
    activeNodes.forEach(n => {
      const level = expandedMacroNode ? n.level : Math.max(0, n.level - 1);
      levelCounts.set(level, (levelCounts.get(level) || 0) + 1);
    });
    const maxNodesInColumn = Math.max(...Array.from(levelCounts.values()), 1);

    // calculate dynamic height 
    const calculatedHeight = maxNodesInColumn * 16 + MARGIN.top + MARGIN.bottom;
    const currentDynamicHeight = Math.max(HEIGHT, calculatedHeight);

    // dynamic padding
    const dynamicPadding = maxNodesInColumn > 20 ? 4 : 12;

    // 4. Compute Sankey with filtered data
    const sankeyGenerator = sankey<any, any>()
      .nodeId(d => d.id) 
      .nodeWidth(15)
      .nodePadding(dynamicPadding) 
      .extent([[MARGIN.left, MARGIN.top], [WIDTH - MARGIN.right, currentDynamicHeight - MARGIN.bottom]]) 
      .nodeAlign((node: any) =>{
        return expandedMacroNode ? node.level : Math.max(0, node.level - 1); 
      }); 

    const result = sankeyGenerator({
      nodes: activeNodes,
      links: activeLinks
    });

    // return processed nodes and links along with the height for the SVG
    return { processedNodes: result.nodes, processedLinks: result.links, DYNAMIC_HEIGHT: currentDynamicHeight };
  }, [dynamicData, expandedMacroNode]);

  if (isLoading || !dynamicData) {
    return (
      <Paper elevation={3} sx={{ p: 3, borderRadius: 2, bgcolor: 'background.paper' }}>
        <Typography variant="body2" color="text.secondary">Loading historical data model...</Typography>
      </Paper>
    );
  }

  return (
    <Paper elevation={15} sx={{ p:3, borderRadius: 2, bgcolor: 'background.paper', width:'1300px',mx: 'auto', placeItems: 'stretch' }}>
      
      {/* Header */}
      <Box mb={3}>
        <Typography variant="h5" fontWeight="bold" color="primary">{dynamicData.title}</Typography>
        <Typography variant="body1" color="text.secondary">{dynamicData.desc}</Typography>
      </Box>

      {/* SVG Canvas */}
      <Box sx={{ display: 'flex', justifyContent: 'center', overflowX: 'auto', overflowY: 'auto' }}>
        <svg width={WIDTH} height={DYNAMIC_HEIGHT}>
          <defs>
            {processedLinks.map((link, i) => {
              const sId = typeof link.source === 'object' ? link.source.id : link.source;
              const tId = typeof link.target === 'object' ? link.target.id : link.target;
              const gradId = `grad-${i}-${scenario}`;
              const sourceColor = COLORS[link.source.category] || "#999";
              const targetColor = COLORS[link.target.category] || "#999";

              return (
                <linearGradient
                  key={gradId}
                  id={gradId}
                  gradientUnits="userSpaceOnUse"
                  x1={link.source.x1}
                  x2={link.target.x0}
                >
                  <stop offset="0%" stopColor={sourceColor} />
                  <stop offset="100%" stopColor={targetColor} />
                </linearGradient>
              );
            })}
          </defs>

          <g>
            {processedLinks.map((link, i) => {
              const sId = typeof link.source === 'object' ? link.source.id : link.source;
              const tId = typeof link.target === 'object' ? link.target.id : link.target;
              const gradId = `grad-${i}-${scenario}`;

              return (
                <path
                  key={`${sId}->${tId}`}
                  d={sankeyLinkHorizontal()(link) || undefined}
                  fill="none"
                  stroke={`url(#${gradId})`}
                  strokeOpacity={highlightedCountry === (link.source as any).name ? 0.9 : 0.4}
                  strokeWidth={Math.max(1, link.width)}
                  style={{ transition: 'all 0.5s ease', cursor: 'pointer' }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.strokeOpacity = '0.8';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.strokeOpacity = highlightedCountry === (link.source as any).name ? '0.9' : '0.4';
                    setTooltip({ visible: false, x: 0, y: 0, content: '' });
                  }}
                  onMouseMove={(e) => {
                    setTooltip({
                      visible: true,
                      x: e.clientX,
                      y: e.clientY,
                      content: `${link.source.name} → ${link.target.name}\n${link.value} Countries`
                    });
                  }}
                />
              );
            })}

            {/* Draw Nodes */}
            {processedNodes.map((node) => {
              const currentExpandables = SCENARIO_EXPANDABLES[scenario] || [];
              const isExpandable = currentExpandables.includes(node.name);
              const displayName = isExpandable ? `${node.name} ${expandedMacroNode === node.name ? '[-]' : '[+]'}` : node.name;

              return (
                <g key={node.id} style={{ transition: 'all 0.5s ease' }}>
                  <rect
                    x={node.x0} y={node.y0}
                    width={(node.x1 || 0) - (node.x0 || 0)}
                    height={(node.y1 || 0) - (node.y0 || 0)}
                    fill={COLORS[node.category] || "#ccc"}
                    rx={2} stroke="#333"
                    style={{ transition: 'all 0.5s ease', cursor: isExpandable ? 'pointer' : 'default' }}
                    onClick={() => {
                      if (isExpandable) setExpandedMacroNode(prev => prev === node.name ? null : node.name);
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.fillOpacity = '1';
                      e.currentTarget.style.stroke = 'black';
                      e.currentTarget.style.strokeWidth = '2';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.fillOpacity = '1';
                      e.currentTarget.style.stroke = '#333';
                      e.currentTarget.style.strokeWidth = '1';
                      setTooltip({ visible: false, x: 0, y: 0, content: '' });
                    }}
                    onMouseMove={(e) => {
                      setTooltip({
                        visible: true,
                        x: e.clientX,
                        y: e.clientY,
                        content: `${node.name}\n${node.value} Countries`
                      });
                    }}
                  />

                  <text
                    x={node.x0! < WIDTH / 2 ? node.x1! + 6 : node.x0! - 6}
                    y={(node.y1! + node.y0!) / 2}
                    dy="0.35em"
                    textAnchor={node.x0! < WIDTH / 2 ? "start" : "end"}
                    fontSize="10px" 
                    fontWeight={isExpandable ? "bold" : "normal"}
                    fill={isExpandable && expandedMacroNode === node.name ? theme.palette.primary.main : theme.palette.text.primary}
                    style={{ transition: 'all 0.5s ease', pointerEvents: 'none' }}
                  >
                    {displayName}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Tooltip */}
        {tooltip.visible && (
          <Box            sx={{
              position: 'fixed',
              top: tooltip.y + 10,
              left: tooltip.x + 10,
              bgcolor: 'background.paper',
              border: '1px solid #ccc',
              borderRadius: 1,
              p: 1,
              pointerEvents: 'none',
              whiteSpace: 'pre-line',
              boxShadow: 3,
              zIndex: 1000,
              fontSize: '12px'
          }}
          >
            {tooltip.content}
          </Box>
        )}
      </Box>
    </Paper>
  );
};

export default Story;