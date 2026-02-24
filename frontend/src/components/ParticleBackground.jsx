import { useCallback, useMemo, memo } from 'react';
import Particles from 'react-particles';
import { loadSlim } from 'tsparticles-slim';

const ParticleBackground = memo(() => {
  const particlesInit = useCallback(async (engine) => {
    await loadSlim(engine);
  }, []);

  const options = useMemo(
    () => ({
      fullScreen: {
        enable: true,
        zIndex: -1,
      },
      background: {
        color: {
          value: 'transparent',
        },
      },
      fpsLimit: 30, // Reduced for better performance
      detectRetina: false, // Disable for performance
      interactivity: {
        events: {
          onClick: {
            enable: false, // Disabled for performance
          },
          onHover: {
            enable: false, // Disabled for performance
          },
          resize: true,
        },
      },
      particles: {
        color: {
          value: ['#ffd700', '#a855f7'],
        },
        links: {
          enable: false, // Disabled for performance
        },
        move: {
          direction: 'none',
          enable: true,
          outModes: {
            default: 'out',
          },
          random: false,
          speed: 0.3, // Slower for smoother feel
          straight: false,
        },
        number: {
          density: {
            enable: true,
            area: 2000, // Larger area = fewer particles
          },
          value: 20, // Reduced from 50
        },
        opacity: {
          value: 0.2, // Fixed value instead of animation
        },
        shape: {
          type: 'circle',
        },
        size: {
          value: { min: 1, max: 2 },
        },
        reduceDuplicates: true,
      },
    }),
    []
  );

  return <Particles id="tsparticles" init={particlesInit} options={options} />;
});

export default ParticleBackground;
