import React from 'react';

interface LogoProps {
    className?: string;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    showText?: boolean;
    subtitle?: string;
    dark?: boolean;
}

const Logo: React.FC<LogoProps> = ({ className = "", size = "md", showText = true, subtitle, dark = false }) => {
    const boxSizeMap = {
        sm: 30,
        md: 36,
        lg: 44,
        xl: 56,
    };
    const textSizeMap = {
        sm: "15px",
        md: "17px",
        lg: "22px",
        xl: "28px",
    };
    const subTextSizeMap = {
        sm: "10px",
        md: "11px",
        lg: "13px",
        xl: "15px",
    };

    const boxSize = boxSizeMap[size];
    const iconSize = Math.round(boxSize * 0.48);

    return (
        <div className={`flex items-center gap-2 ${className}`} style={{ userSelect: 'none' }}>
            {/* Logo mark — clean dark rounded square, same as navbar */}
            <div style={{
                width: boxSize,
                height: boxSize,
                background: dark ? '#ffffff' : '#111827',
                borderRadius: Math.round(boxSize * 0.28),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
            }}>
                <svg viewBox="0 0 100 100" fill="none" width={iconSize} height={iconSize}>
                    <path
                        d="M35 30 H65 V45 H80 V65 H65 V80 H35 V65 H20 V45 H35 V30Z"
                        fill={dark ? '#111827' : 'white'}
                    />
                </svg>
            </div>

            {showText && (
                <div>
                    <span style={{
                        fontWeight: 800,
                        fontSize: textSizeMap[size],
                        letterSpacing: '-0.025em',
                        color: dark ? '#ffffff' : '#111827',
                        lineHeight: 1,
                        fontFamily: "'Inter', system-ui, sans-serif",
                    }}>
                        CAVISTA
                    </span>
                    {subtitle && (
                        <div style={{
                            fontSize: subTextSizeMap[size],
                            color: dark ? 'rgba(255,255,255,0.5)' : '#9CA3AF',
                            fontWeight: 500,
                            marginTop: 1,
                            lineHeight: 1,
                            fontFamily: "'Inter', system-ui, sans-serif",
                        }}>
                            {subtitle}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default Logo;
