import { useEffect, useState, useRef } from 'react';
import * as d3 from 'd3';
import { Box, Typography, Paper } from '@mui/material';
import Papa from 'papaparse';

interface GeoMapProps {
  onCountrySelect: (countryCode: string, countryName: string) => void;
  selectedCountry?: string | null;
}

interface CountryData {
  country_code: string;
  country_name: string;
  latest_regime: string;
}

const BASE_WIDTH = 1000;
const BASE_HEIGHT = 560;

export default function GeoMap({ onCountrySelect, selectedCountry }: GeoMapProps) {
  const [data, setData] = useState<Map<string, CountryData>>(new Map());
  const mapRef = useRef<SVGSVGElement>(null);
  const [hoveredCountry, setHoveredCountry] = useState<string | null>(null);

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
            const countryMap = new Map<string, CountryData>();

            rows.forEach((row: any) => {
              const code = row.country_code;
              const name = row.country_name;
              const year = row.year;

              if (!code || !name) return;

              if (year === '2020' || year === '2019') {
                const isDemocracy = String(row.is_democracy).toUpperCase() === 'TRUE';
                const isColony = String(row.is_colony).toUpperCase() === 'TRUE';

                let regime = 'Other';
                if (isColony) regime = 'Colony';
                else if (isDemocracy) regime = 'Democracy';
                else regime = 'Dictatorship';

                countryMap.set(code, {
                  country_code: code,
                  country_name: name,
                  latest_regime: regime
                });
              }
            });

            setData(countryMap);
          },
        });
      } catch (error) {
        console.error('Error loading data:', error);
      }
    };

    loadData();
  }, []);

  useEffect(() => {
    if (data.size === 0) return;
    initMap();
  }, [data, selectedCountry, hoveredCountry]);

  async function initMap() {
    if (!mapRef.current) return;

    d3.select(mapRef.current).selectAll('*').remove();

    const worldData: any = await d3.json('https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson');
    const svg = d3.select(mapRef.current);

    const projection = d3.geoNaturalEarth1()
      .scale(Math.min(BASE_WIDTH / 5.8, BASE_HEIGHT / 2.1))
      .translate([BASE_WIDTH / 2, BASE_HEIGHT / 2]);

    const path = d3.geoPath().projection(projection);

    const colorScale: Record<string, string> = {
      'Democracy': '#4ac0de',
      'Dictatorship': '#f87171',
      'Colony': '#94a3b8',
      'Other': '#fbbf24'
    };

    // Draw countries
    svg.append('g')
      .selectAll('path')
      .data(worldData.features)
      .join('path')
      .attr('d', path as any)
      .attr('fill', (d: any) => {
        const countryData = data.get(d.id);
        return countryData ? colorScale[countryData.latest_regime] || '#e0e0e0' : '#e0e0e0';
      })
      .attr('stroke', '#fff')
      .attr('stroke-width', 0.5)
      .attr('opacity', (d: any) => {
        if (!selectedCountry) return 1;
        return d.id === selectedCountry ? 1 : 0.4;
      })
      .attr('filter', (d: any) => {
        if (d.id === selectedCountry) return 'url(#selectedGlow)';
        if (d.id === hoveredCountry) return 'url(#hoverGlow)';
        return 'none';
      })
      .style('cursor', 'pointer')
      .on('mouseover', (_: any, d: any) => {
        if (data.has(d.id)) setHoveredCountry(d.id);
      })
      .on('mouseout', () => setHoveredCountry(null))
      .on('click', (_: any, d: any) => {
        const countryData = data.get(d.id);
        if (countryData) onCountrySelect(countryData.country_code, countryData.country_name);
      })
      .append('title')
      .text((d: any) => {
        const countryData = data.get(d.id);
        return countryData ? `${countryData.country_name}\n${countryData.latest_regime}` : d.properties.name;
      });

    // Filters for interactions
    svg.append('defs')
      .append('filter')
      .attr('id', 'selectedGlow')
      .html(`
        <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
        <feMerge>
          <feMergeNode in="coloredBlur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      `);

    svg.append('defs')
      .append('filter')
      .attr('id', 'hoverGlow')
      .html(`
        <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
        <feMerge>
          <feMergeNode in="coloredBlur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      `);

    // Map Title
    svg.append('text')
      .attr('x', BASE_WIDTH / 2)
      .attr('y', 20)
      .attr('text-anchor', 'middle')
      .style('font-size', '36px')
      .style('font-weight', 'bold')
      .text('World Political Regimes (2020)');

    // Legend
    const legendX = 20;
    const legendY = BASE_HEIGHT - 120;
    const legend = svg.append('g').attr('transform', `translate(${legendX}, ${legendY})`);

    const legendData = [
      { label: 'Democracy', color: '#4ac0de' },
      { label: 'Dictatorship', color: '#f87171' },
      { label: 'Colony/Territory', color: '#94a3b8' },
      { label: 'Other/Unknown', color: '#fbbf24' }
    ];

    const boxSize = 16;

    legend.selectAll('rect')
      .data(legendData)
      .join('rect')
      .attr('y', (_: any, i: number) => i * (boxSize + 5))
      .attr('width', boxSize)
      .attr('height', boxSize)
      .attr('fill', (d: any) => d.color)
      .attr('stroke', '#666')
      .attr('stroke-width', 1);

    legend.selectAll('text')
      .data(legendData)
      .join('text')
      .attr('x', boxSize + 10)
      .attr('y', (_: any, i: number) => i * (boxSize + 5) + boxSize / 2)
      .attr('dy', '0.35em')
      .style('font-size', '14px')
      .style('fill', '#333')
      .text((d: any) => d.label);

    legend.append('text')
      .attr('y', -10)
      .style('font-size', '14px')
      .style('font-weight', 'bold')
      .text('Regime Type');
  }

  return (
    <Paper elevation={2} sx={{ p: 2, bgcolor: 'background.paper', overflow: 'hidden' }}>
      <Box 
        sx={{
          width: '100%', 
          height: { xs: 260, md: 260 },
          overflow: 'hidden'
        }}
      >
        <svg 
          ref={mapRef} 
          viewBox={`0 0 ${BASE_WIDTH} ${BASE_HEIGHT}`} 
          width="100%" 
          height="100%" 
          preserveAspectRatio="xMidYMid meet" 
        />
      </Box>
      {selectedCountry && (
        <Box sx={{ mt: 2, p: 1.5, bgcolor: '#f0f9ff', borderRadius: 1, borderLeft: '4px solid', borderColor: 'primary.main' }}>
          <Typography variant="body2" fontWeight="bold">
            Selected: {data.get(selectedCountry)?.country_name} ({selectedCountry})
          </Typography>
        </Box>
      )}
    </Paper>
  );
}
// import { useEffect, useState, useRef } from 'react';
// import * as d3 from 'd3';
// import { Box, Typography, Paper } from '@mui/material';
// import Papa from 'papaparse';

// interface GeoMapProps {
//   onCountrySelect: (countryCode: string, countryName: string) => void;
//   selectedCountry?: string | null;
// }

// interface CountryData {
//   country_code: string;
//   country_name: string;
//   latest_regime: string;
// }

// export default function GeoMap({ onCountrySelect, selectedCountry }: GeoMapProps) {
//   const [data, setData] = useState<Map<string, CountryData>>(new Map());
//   const mapRef = useRef<SVGSVGElement>(null);
//   const containerRef = useRef<HTMLDivElement>(null);
//   const [size, setSize] = useState({ width: 1000, height: 360 });
//   const [hoveredCountry, setHoveredCountry] = useState<string | null>(null);

//   useEffect(() => {
//     const loadData = async () => {
//       try {
//         const response = await fetch('/data/clean.csv');
//         const text = await response.text();

//         Papa.parse(text, {
//           header: true, // Use column names instead of indices
//           skipEmptyLines: true,
//           complete: (results: any) => {
//             const rows = results.data;
//             const countryMap = new Map<string, CountryData>();

//             rows.forEach((row: any) => {
//               const code = row.country_code;
//               const name = row.country_name;
//               const year = row.year;

//               if (!code || !name) return;

//               // Filter for 2020 data (fallback to 2019 if missing)
//               if (year === '2020' || year === '2019') {
//                 const isDemocracy = String(row.is_democracy).toUpperCase() === 'TRUE';
//                 const isColony = String(row.is_colony).toUpperCase() === 'TRUE';

//                 let regime = 'Other';
//                 if (isColony) regime = 'Colony';
//                 else if (isDemocracy) regime = 'Democracy';
//                 else regime = 'Dictatorship';

//                 countryMap.set(code, {
//                   country_code: code,
//                   country_name: name,
//                   latest_regime: regime
//                 });
//               }
//             });

//             setData(countryMap);
//           },
//         });
//       } catch (error) {
//         console.error('Error loading data:', error);
//       }
//     };

//     loadData();
//   }, []);

//   useEffect(() => {
//     const handleResize = () => {
//       if (containerRef.current) {
//         const rect = containerRef.current.getBoundingClientRect();
//         setSize({ width: rect.width, height: rect.height });
//       }
//     };

//     window.addEventListener('resize', handleResize);
//     handleResize();
//     return () => window.removeEventListener('resize', handleResize);
//   }, []);

//   useEffect(() => {
//     if (size.width === 0 || size.height === 0 || data.size === 0) return;
//     initMap();
//   }, [data, size, selectedCountry, hoveredCountry]);

//   async function initMap() {
//     if (!mapRef.current) return;

//     d3.select(mapRef.current).selectAll('*').remove();

//     const worldData: any = await d3.json('https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson');
//     const svg = d3.select(mapRef.current);

//     const projection = d3.geoNaturalEarth1()
//       .scale(Math.min(size.width / 5.8, size.height / 2.1))
//       .translate([size.width / 2, size.height / 2]);

//     const path = d3.geoPath().projection(projection);

//     const colorScale: Record<string, string> = {
//       'Democracy': '#4ac0de',
//       'Dictatorship': '#f87171',
//       'Colony': '#94a3b8',
//       'Other': '#fbbf24'
//     };

//     // Draw countries
//     svg.append('g')
//       .selectAll('path')
//       .data(worldData.features)
//       .join('path')
//       .attr('d', path as any)
//       .attr('fill', (d: any) => {
//         const countryData = data.get(d.id);
//         return countryData ? colorScale[countryData.latest_regime] || '#e0e0e0' : '#e0e0e0';
//       })
//       .attr('stroke', '#fff')
//       .attr('stroke-width', 0.5)
//       .attr('opacity', (d: any) => {
//         if (!selectedCountry) return 1;
//         return d.id === selectedCountry ? 1 : 0.4;
//       })
//       .attr('filter', (d: any) => {
//         if (d.id === selectedCountry) return 'url(#selectedGlow)';
//         if (d.id === hoveredCountry) return 'url(#hoverGlow)';
//         return 'none';
//       })
//       .style('cursor', 'pointer')
//       .on('mouseover', (_: any, d: any) => {
//         if (data.has(d.id)) setHoveredCountry(d.id);
//       })
//       .on('mouseout', () => setHoveredCountry(null))
//       .on('click', (_: any, d: any) => {
//         const countryData = data.get(d.id);
//         if (countryData) onCountrySelect(countryData.country_code, countryData.country_name);
//       })
//       .append('title')
//       .text((d: any) => {
//         const countryData = data.get(d.id);
//         return countryData ? `${countryData.country_name}\n${countryData.latest_regime}` : d.properties.name;
//       });

//     // Filters for interactions
//     svg.append('defs')
//       .append('filter')
//       .attr('id', 'selectedGlow')
//       .html(`
//         <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
//         <feMerge>
//           <feMergeNode in="coloredBlur"/>
//           <feMergeNode in="SourceGraphic"/>
//         </feMerge>
//       `);

//     svg.append('defs')
//       .append('filter')
//       .attr('id', 'hoverGlow')
//       .html(`
//         <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
//         <feMerge>
//           <feMergeNode in="coloredBlur"/>
//           <feMergeNode in="SourceGraphic"/>
//         </feMerge>
//       `);

//     // Map Title
//     svg.append('text')
//       .attr('x', size.width / 2)
//       .attr('y', 20)
//       .attr('text-anchor', 'middle')
//       .style('font-size', '14px')
//       .style('font-weight', 'bold')
//       .text('World Political Regimes (2020)');

//     // Legend
//     const legendX = 20;
//     const legendY = size.height - 120;
//     const legend = svg.append('g').attr('transform', `translate(${legendX}, ${legendY})`);

//     const legendData = [
//       { label: 'Democracy', color: '#4ac0de' },
//       { label: 'Dictatorship', color: '#f87171' },
//       { label: 'Colony/Territory', color: '#94a3b8' },
//       { label: 'Other/Unknown', color: '#fbbf24' }
//     ];

//     const boxSize = 16;

//     legend.selectAll('rect')
//       .data(legendData)
//       .join('rect')
//       .attr('y', (_: any, i: number) => i * (boxSize + 5))
//       .attr('width', boxSize)
//       .attr('height', boxSize)
//       .attr('fill', (d: any) => d.color)
//       .attr('stroke', '#666')
//       .attr('stroke-width', 1);

//     legend.selectAll('text')
//       .data(legendData)
//       .join('text')
//       .attr('x', boxSize + 10)
//       .attr('y', (_: any, i: number) => i * (boxSize + 5) + boxSize / 2)
//       .attr('dy', '0.35em')
//       .style('font-size', '12px')
//       .style('fill', '#333')
//       .text((d: any) => d.label);

//     legend.append('text')
//       .attr('y', -10)
//       .style('font-size', '12px')
//       .style('font-weight', 'bold')
//       .text('Regime Type');
//   }

//   return (
//     <Paper elevation={2} sx={{ p: 2, bgcolor: 'background.paper', overflow: 'hidden',}}>
//       <Box 
//       ref={containerRef} 
//       sx={{
//         width: '100%', 
//         height: { xs: 260,  md: 560 }, 
//         overflow: 'hidden'}}>
//         <svg ref={mapRef} width="100%" height="100%" />
//       </Box>
//       {selectedCountry && (
//         <Box sx={{ mt: 2, p: 1.5, bgcolor: '#f0f9ff', borderRadius: 1, borderLeft: '4px solid', borderColor: 'primary.main' }}>
//           <Typography variant="body2" fontWeight="bold">
//             Selected: {data.get(selectedCountry)?.country_name} ({selectedCountry})
//           </Typography>
//         </Box>
//       )}
//     </Paper>
//   );
// }

