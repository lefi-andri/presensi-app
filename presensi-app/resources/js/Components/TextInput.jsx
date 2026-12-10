import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Input } from '@/Components/metronic/input';

export default forwardRef(function TextInput({ isFocused = false, type = 'text', ...props }, ref) {
    const localRef = useRef(null);
    useImperativeHandle(ref, () => ({ focus: () => localRef.current?.focus() }));
    useEffect(() => { if (isFocused) localRef.current?.focus(); }, [isFocused]);
    return <Input type={type} variant="lg" {...props} ref={localRef} />;
});
