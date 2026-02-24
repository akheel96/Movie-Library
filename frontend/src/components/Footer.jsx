import { motion } from 'framer-motion';

function Footer() {
  const currentYear = new Date().getFullYear();
  
  return (
    <motion.footer 
      className="footer"
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
    >
      <div className="container">
        <div className="footer-content">
          <div className="footer-logo">
            🎬 MovieLib<span>India</span>
          </div>
          
          <div className="footer-links">
            <a href="#" className="footer-link">About</a>
            <a href="#" className="footer-link">Privacy</a>
            <a href="#" className="footer-link">Terms</a>
            <a href="#" className="footer-link">Contact</a>
          </div>
          
          <p className="footer-copyright">
            © {currentYear} MovieLib India • Built with ❤️ for Indian Cinema
          </p>
        </div>
      </div>
    </motion.footer>
  );
}

export default Footer;
