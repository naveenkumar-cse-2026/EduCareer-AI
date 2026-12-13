import pdfParse from 'pdf-parse';

const KNOWN_SKILLS = [
  'JavaScript', 'TypeScript', 'React', 'Node.js', 'Express', 'Python',
  'Java', 'C++', 'SQL', 'PostgreSQL', 'MongoDB', 'Supabase', 'Docker',
  'Kubernetes', 'AWS', 'Git', 'scikit-learn', 'TensorFlow', 'PyTorch',
  'Tailwind CSS', 'HTML', 'CSS', 'REST API', 'Machine Learning',
  'Data Analysis', 'Power BI', 'Tableau', 'Linux', 'Cybersecurity',
];

export async function extractResumeFromPdfBuffer(buffer) {
  const parsed = await pdfParse(buffer);
  const text = (parsed.text || '').replace(/\r/g, '\n').trim();
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const lower = text.toLowerCase();
  const detectedSkills = KNOWN_SKILLS.filter((skill) =>
    lower.includes(skill.toLowerCase())
  );

  const education = lines.filter((l) =>
    /(b\.e|b\.tech|m\.tech|b\.sc|cgpa|gpa|university|college|higher secondary|school)/i.test(l)
  ).slice(0, 6);

  const projects = lines.filter((l) =>
    /(project|built|developed|implemented|system|application|platform|dashboard)/i.test(l)
  ).slice(0, 8);

  const experience = lines.filter((l) =>
    /(intern|experience|developer|engineer|analyst|trainee|worked)/i.test(l)
  ).slice(0, 6);

  return {
    text,
    pageCount: parsed.numpages || 1,
    sections: {
      education,
      skills: detectedSkills,
      projects,
      experience,
    },
  };
}
