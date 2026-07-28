import React from 'react';

interface LotusLogoProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  className?: string;
}

export const LotusLogo: React.FC<LotusLogoProps> = ({ size = 120, className = '', ...props }) => {
  return (
    <svg 
      viewBox="0 0 100 100" 
      width={size} 
      height={size} 
      className={`${className} select-none`} 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      {/* Central petal */}
      <path 
        d="M50 15 C42 35, 42 65, 50 85 C58 65, 58 35, 50 15 Z" 
        fill="currentColor" 
      />
      
      {/* Inner-mid left petal */}
      <path 
        d="M50 30 C30 45, 30 75, 50 85 C38 75, 42 55, 50 30 Z" 
        fill="currentColor" 
        opacity="0.9"
      />
      
      {/* Inner-mid right petal */}
      <path 
        d="M50 30 C70 45, 70 75, 50 85 C62 75, 58 55, 50 30 Z" 
        fill="currentColor" 
        opacity="0.9"
      />

      {/* Far-left petal */}
      <path 
        d="M50 45 C15 55, 20 80, 50 85 C28 80, 38 65, 50 45 Z" 
        fill="currentColor" 
        opacity="0.75"
      />

      {/* Far-right petal */}
      <path 
        d="M50 45 C85 55, 80 80, 50 85 C72 80, 62 65, 50 45 Z" 
        fill="currentColor" 
        opacity="0.75"
      />
    </svg>
  );
};
