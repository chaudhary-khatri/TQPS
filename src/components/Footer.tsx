import React from "react";
import Link from "next/link";
import { Facebook, Twitter, Instagram, Linkedin, Heart } from "lucide-react";

const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();
  
  return (
    <footer className="hidden md:block bg-gradient-to-r from-blue-700 to-blue-800 text-white mt-auto pt-10 pb-6 md:pt-16 md:pb-8 transition-all shadow-inner border-t border-blue-600">
      {/* Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main Grid: 2 cols on mobile (though hidden), 5 cols on large screens */}
        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10 mb-12">
          
          {/* Brand Column */}
          <div className="col-span-2 lg:col-span-2">
            <Link href="/" className="flex items-center gap-2 mb-3 md:mb-4 group">
               {/* Logo: White background with blue text for pop */}
               <div className="w-7 h-7 md:w-8 md:h-8 rounded-lg bg-white text-blue-700 flex items-center justify-center font-bold text-base md:text-lg shadow-sm group-hover:scale-105 transition-transform">Q</div>
               <span className="text-lg md:text-xl font-bold tracking-tight">The Question Papers</span>
            </Link>
            <p className="text-blue-100 text-xs md:text-sm leading-relaxed mb-5 max-w-sm font-medium opacity-90">
              Empowering students with comprehensive resources, past papers, and study notes for academic excellence.
            </p>
            
            {/* Social Links */}
            <div className="flex gap-3">
              {[
                { href: "https://facebook.com", icon: <Facebook size={16} />, label: "Facebook" },
                { href: "https://twitter.com", icon: <Twitter size={16} />, label: "Twitter" },
                { href: "https://instagram.com", icon: <Instagram size={16} />, label: "Instagram" },
                { href: "https://linkedin.com", icon: <Linkedin size={16} />, label: "LinkedIn" },
              ].map((social, index) => (
                <Link 
                  key={index}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-9 h-9 md:w-10 md:h-10 flex items-center justify-center rounded-xl bg-white/10 hover:bg-white text-white hover:text-blue-700 transition-all duration-300 hover:-translate-y-1 shadow-sm border border-white/5"
                  aria-label={social.label}
                >
                  {/* FIXED: Added <any> to ReactElement casting to allow className prop */}
                  {React.cloneElement(social.icon as React.ReactElement<any>, { className: "w-4 h-4 md:w-5 md:h-5" })}
                </Link>
              ))}
            </div>
          </div>

          {/* Links Columns */}
          <div className="col-span-1">
            <h4 className="font-bold mb-3 md:mb-6 text-sm md:text-base tracking-wide">Resources</h4>
            <ul className="space-y-2 md:space-y-4 text-xs md:text-sm">
              <li><Link href="/question-papers" className="text-blue-100 hover:text-white transition-colors hover:translate-x-1 inline-block">Question Papers</Link></li>
              <li><Link href="/notes" className="text-blue-100 hover:text-white transition-colors hover:translate-x-1 inline-block">Study Notes</Link></li>
              <li><Link href="/ai-notes" className="text-blue-100 hover:text-white transition-colors hover:translate-x-1 inline-block">AI Notes</Link></li>
              <li><Link href="/blogs" className="text-blue-100 hover:text-white transition-colors hover:translate-x-1 inline-block">Student Blog</Link></li>
            </ul>
          </div>

          <div className="col-span-1">
            <h4 className="font-bold mb-3 md:mb-6 text-sm md:text-base tracking-wide">Company</h4>
            <ul className="space-y-2 md:space-y-4 text-xs md:text-sm">
              <li><Link href="/about" className="text-blue-100 hover:text-white transition-colors hover:translate-x-1 inline-block">About Us</Link></li>
              <li><Link href="/contact" className="text-blue-100 hover:text-white transition-colors hover:translate-x-1 inline-block">Contact</Link></li>
              <li><Link href="/forum" className="text-blue-100 hover:text-white transition-colors hover:translate-x-1 inline-block">Community</Link></li>
            </ul>
          </div>

          <div className="col-span-2 lg:col-span-1 mt-4 lg:mt-0">
            <h4 className="font-bold mb-3 md:mb-6 text-sm md:text-base tracking-wide">Legal</h4>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 lg:block lg:space-y-4 text-xs md:text-sm">
              <li><Link href="/legal/privacy-policy" className="text-blue-100 hover:text-white transition-colors hover:underline">Privacy Policy</Link></li>
              <li><Link href="/legal/terms" className="text-blue-100 hover:text-white transition-colors hover:underline">Terms of Service</Link></li>
              <li><Link href="/legal/cookie-policy" className="text-blue-100 hover:text-white transition-colors hover:underline">Cookie Policy</Link></li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 md:pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-3 md:gap-4 text-center md:text-left">
          <p className="text-blue-200 text-xs md:text-sm font-medium">
            © {currentYear} The Question Papers.
          </p>
          
          <div className="flex items-center gap-1.5 text-xs md:text-sm text-blue-100 bg-black/20 px-3 py-1.5 rounded-full border border-white/5 shadow-sm backdrop-blur-sm">
            <span>Made with</span>
            <Heart size={12} className="text-rose-400 fill-rose-400 animate-pulse" />
            <span>for students.</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;