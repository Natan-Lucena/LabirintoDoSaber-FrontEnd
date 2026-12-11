
import React, { useId } from 'react';
import './Input.css';

function Input({ label, type, placeholder, value, onChange }) {
  const id = useId();
  return (
    <div className="input-group ds-input-field">
      <label className="input-label" htmlFor={id}>{label}</label>
      <input
        id={id}
        className="custom-input"
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}

export default Input;
