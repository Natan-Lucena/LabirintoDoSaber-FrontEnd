import React from 'react';
import './Button.css';


function Button({ onClick, children }) {
  return (
    <button className="custom-button ds-button-legacy" onClick={onClick}>
      {children}
    </button>
  );
}

export default Button;
