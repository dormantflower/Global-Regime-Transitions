import React from 'react';
import { Card, CardContent, Typography } from '@mui/material';

// --- CASE STUDY NARRATIVES ---
export const EXAMPLES = {
  origin: {
    country: "Zimbabwe",
    period: "1950-1975",
    story: "Zimbabwe was a British colony until 1980s. The data shows it transitioning from colonial rule toward independence, eventually falling into the autocracy trap as a civilian dictatorship.",
    highlight: "Zimbabwe's path: British Colony → Civilian Dictatorship"
  },
  dawn: {
    country: "South Korea",
    period: "1980-2000",
    story: "South Korea's transformation from military dictatorship in 1980 to a thriving democracy by 2000 is one of the 20th century's remarkable democratization stories. It shows dictatorship is not permanent.",
    highlight: "South Korea's path: Military Dictatorship → Presidential Democracy"
  },
  betrayal: {
    country: "Nepal",
    period: "2000-2020",
    story: "Nepal serves as a prime example of political volatility during regime transitions. After its democracy collapsed into a Royal Dictatorship in 2002, the timeline reveals intense instability, constitutional turmoil, and the ultimate abolition of the monarchy before returning to democratic rule.",
    highlight: "Nepal's path: Democracy → Royal Dictatorship → Democratic Recovery"
  }
};

interface CaseStudyCardProps {
  scenario: 'origin' | 'dawn' | 'betrayal';
}

const ExampleCard: React.FC<CaseStudyCardProps> = ({ scenario }) => {
  const caseStudy = EXAMPLES[scenario];

  if (!caseStudy) return null;

  return (
    <Card sx={{ mb: 3, bgcolor: '#f0f9ff', borderLeft: '4px solid', borderColor: 'primary.main', width: '600px' }}>
      <CardContent>
        <Typography variant="h6" fontWeight="bold" gutterBottom>
          Example: {caseStudy.country}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          <strong>Period:</strong> {caseStudy.period}
        </Typography>
        <Typography variant="body2" color="text.primary" sx={{ mb: 1 }}>
          {caseStudy.story}
        </Typography>
        <Typography variant="body2" sx={{ fontStyle: 'italic', color: 'primary.main', fontWeight: 'bold' }}>
          {caseStudy.highlight}
        </Typography>
      </CardContent>
    </Card>
  );
};

export default ExampleCard;