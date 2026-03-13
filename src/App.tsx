
import React, { useState } from 'react';
import { Container, Box, Typography, Button, Stack } from '@mui/material';
import Story from './components/story'
import AreaChart from './components/areaChart';
import GeoMap from './components/geoMap';
import TimelineSlider from './components/timelineSlider';
import StackedFemaleLeader from './components/fLeader';
import EventLeaderTimeline from './components/event';
import FullSankey from './components/full';
import ExampleCard from './components/exampleCard';

type Phase = 'intro' | 'story1' | 'story2' | 'story3' | 'explorer';

const App: React.FC = () => {
  const [phase, setPhase] = useState<Phase>('intro');
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [selectedCountryName, setSelectedCountryName] = useState<string | null>(null);
  const [timelineYear, setTimelineYear] = useState(1950);
  const [fadeIn, setFadeIn] = useState(true);

  // Handle phase transitions with fade effect
  const transitionToPhase = (newPhase: Phase) => {
    setFadeIn(false);
    setTimeout(() => {
      setPhase(newPhase);
      setFadeIn(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 500);
  };

  const handleCountrySelect = (code: string | null, name: string | null) => {
    setSelectedCountry(code);
    setSelectedCountryName(name);
  };

  return (
    <Box sx={{ bgcolor: '#f3f4f6', minHeight: '100vh', pb: 4 }}>
      <Container maxWidth={false} sx={{ py: 2 }}>
        {/* Introduction */}
        {phase === 'intro' && (
          <Box sx={{ opacity: fadeIn ? 1 : 0, transition: 'opacity 0.5s ease-in-out'}}>
          {/* Header */}
          <Box sx={(theme) => ({ py: 1.5, textAlign: 'center', color: theme.palette.primary.main })}>
            <Typography variant="h3" fontWeight="bold">Global Regime Transitions</Typography>
          </Box>
          <Box sx={{ my: 1 }}>
            <AreaChart />
          </Box>
          </Box>
        )}

        {/* Story Piece 1: Post-Colonial Transitions */}
        {phase === 'story1' && (
          <Box sx={{opacity: fadeIn ? 1 : 0, transition: 'opacity 0.5s ease-in-out',}}>
                <Story scenario="origin" highlightedCountry={selectedCountry || undefined} />
                <Stack spacing={2} sx={{ my: 4, mx:'6%' }} direction={{ xs: 'column', md: 'row' }}>
                  <ExampleCard scenario="origin" />
                  <EventLeaderTimeline countryCode="ZWE" />
                </Stack>
          </Box>
        )}

        {/* Story Piece 2: The Democratization Wave */}
        {phase === 'story2' && (
          <Box sx={{opacity: fadeIn ? 1 : 0, transition: 'opacity 0.5s ease-in-out',}}>
                <Story scenario="dawn" highlightedCountry={selectedCountry || undefined} />
                <Stack spacing={2} sx={{ my: 4, mx:'6%' }} direction={{ xs: 'column', md: 'row' }}>
                  <ExampleCard scenario="dawn" />
                  <EventLeaderTimeline countryCode="KOR" />
                </Stack>
          </Box>
        )}

        {/* Story Piece 3: Democratic Backsliding */}
        {phase === 'story3' && (
          <Box sx={{opacity: fadeIn ? 1 : 0,transition: 'opacity 0.5s ease-in-out',my: 3,}}>
            <Story scenario="betrayal" highlightedCountry={selectedCountry || undefined} />
            <Stack spacing={2} sx={{ my: 4, mx:'6%' }} direction={{ xs: 'column', md: 'row' }}>
              <ExampleCard scenario="betrayal" />
              <EventLeaderTimeline countryCode="NPL" />
            </Stack>

          </Box>
        )}

        {/* Exploreration */}
        {phase === 'explorer' && (
          <Box sx={{opacity: fadeIn ? 1 : 0, transition: 'opacity 0.5s ease-in-out'}}>
            <Stack 
              direction={{ xs: 'column', lg: 'row' }} 
              spacing={3}
              alignItems="stretch"
              sx={{ width: '100%' }}
            >
              
              <Box sx={{ flex: 3,minWidth: 0,display: 'flex', flexDirection: 'column',gap: 1}}>
                <GeoMap selectedCountry={selectedCountry} onCountrySelect={handleCountrySelect} />
                <TimelineSlider year={timelineYear} onYearChange={setTimelineYear} />
              </Box>

              <Box sx={{ flex: 6, minWidth: 0, }}>
                <FullSankey selectedCountry={selectedCountry} timelineYear={timelineYear} />
              </Box>

            </Stack>
            <Stack spacing={4} sx={{ my: 4 }} direction={{ xs: 'column', md: 'row' }}>
              <Box sx={{ flex:3 }}>
                <StackedFemaleLeader />
              </Box>

              {selectedCountry && (
                <Box sx={{ flex: 6}}>
                  <EventLeaderTimeline countryCode={selectedCountry} />
                </Box>
              )}
            </Stack>

          </Box>
        )}

      </Container>

      {/* button control */}
      {(phase === 'intro' || phase === 'story1' || phase === 'story2' || phase === 'story3' || phase === 'explorer') && (
        <>
          {phase !== 'intro' && (
            <Button variant="contained"
              onClick={() => {
                if (phase === 'story1') transitionToPhase('intro');
                else if (phase === 'story2') transitionToPhase('story1');
                else if (phase === 'story3') transitionToPhase('story2');
                else transitionToPhase('story3');
              }}
              sx={{position: 'fixed',
                left: { xs: 8, md: 16 },
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 10,
                minWidth: { xs: 30, md: 30 },
                fontSize: { xs: '0.8rem', md: '0.95rem' },
                borderRadius: 999,
              }}
            >
              ←
            </Button>
          )}

          {phase !== 'explorer' && (
            <Button
              variant="contained"
              onClick={() => {
                if (phase === 'intro') transitionToPhase('story1');
                else if (phase === 'story1') transitionToPhase('story2');
                else if (phase === 'story2') transitionToPhase('story3');
                else transitionToPhase('explorer');
              }}
              sx={{position: 'fixed',
                right: { xs: 8, md: 16 },
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 10,
                minWidth: { xs: 30, md: 30 },
                fontSize: { xs: '0.8rem', md: '0.95rem' },
                borderRadius: 999,
              }}
            >
              →
            </Button>
          )}
        </>
      )}
    </Box>
  );
};

export default App;