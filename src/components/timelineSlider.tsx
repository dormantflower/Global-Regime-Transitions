import React from 'react';
import { Slider, Box, Typography, Paper } from '@mui/material';

interface TimelineSliderProps {
  year: number;
  onYearChange: (year: number) => void;
  minYear?: number;
  maxYear?: number;
}

const TimelineSlider: React.FC<TimelineSliderProps> = ({ year, onYearChange, minYear = 1950, maxYear = 2020 }) => {
  const marks = [
    { value: 1950, label: '1950' },
    { value: 1975, label: '1975' },
    { value: 2000, label: '2000' },
    { value: 2020, label: '2020' },
  ];

  return (
    <Paper elevation={2} sx={{ p: 3, bgcolor: 'background.paper', textAlign: 'center' }}>
      
      <Typography variant="h5" fontWeight="bold" color="primary" sx={{ mb: 2 }}>
        {year}
      </Typography>

      <Box sx={{ px: 2 }}>
        <Slider
          value={year}
          onChange={(_, newValue) => onYearChange(newValue as number)}
          min={minYear}
          max={maxYear}
          step={1}
          marks={marks}
          valueLabelDisplay="auto"
          sx={{
            '& .MuiSlider-markLabel': {
              fontSize: '0.85rem',
              fontWeight: '500',
            },
          }}
        />
      </Box>
      
    </Paper>
  );
};

export default TimelineSlider;
