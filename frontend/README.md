# Maestro Studio Frontend

A stunning, professional React application for AI-powered video creation with an enhanced user experience.

## ✨ Features

### 🎨 **Professional Design**
- **Modern UI**: Gradient backgrounds, glassmorphism effects, and smooth animations
- **Responsive Layout**: Optimized for desktop, tablet, and mobile devices
- **Dark Theme**: Carefully crafted color palette for extended use
- **Interactive Elements**: Hover effects, micro-animations, and visual feedback

### 🚀 **Enhanced User Experience**
- **Progress Tracking**: Real-time progress bar showing completion status
- **Status Indicators**: Visual status for each step (pending, active, completed)
- **Typing Indicators**: Animated dots when user is typing
- **Loading States**: Beautiful loading animations and overlays
- **Error Handling**: Clear error messages with professional styling

### 🎯 **Workflow Features**
- **Step-by-Step Process**: Clear visual progression through the video creation pipeline
- **Live Preview**: Real-time updates as content is generated
- **Interactive Editors**: Monaco editor integration for script and code editing
- **Video Player**: Built-in video player for final output
- **Download Options**: Easy download and sharing of completed videos

### 🎪 **Visual Enhancements**
- **Animated Backgrounds**: Subtle gradient animations and particle effects
- **Icon System**: Lucide React icons with custom styling
- **Typography**: Professional font hierarchy with gradient text effects
- **Shadows & Glows**: Depth and visual interest through shadow effects
- **Smooth Transitions**: Fluid animations between states

## 🛠️ Technology Stack

- **React 18** - Modern React with hooks and concurrent features
- **Vite** - Fast build tool and development server
- **Tailwind CSS** - Utility-first CSS framework
- **Monaco Editor** - Professional code editing experience
- **Lucide React** - Beautiful icon library
- **Inter Font** - Professional typography

## 🚀 Getting Started

### Prerequisites
- Node.js 16+
- npm or yarn
- Backend server running (see backend README)

### Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start development server:**
   ```bash
   npm run dev
   ```

3. **Open in browser:**
   ```
   http://localhost:5173
   ```

### Build for Production

```bash
npm run build
npm run preview
```

## 🎯 How to Use

### 1. **Enter Your Topic**
- Type any complex topic you want to create a video about
- Watch the typing indicator as you type
- Click "Start Creating" to begin the process

### 2. **AI Script Generation**
- The system generates a professional script with narration cues
- Edit the script in the Monaco editor if needed
- Click "Generate Animation Code" when ready

### 3. **Code Generation**
- AI converts your script into Manim Python code
- Review and modify the generated code
- Click "Render Final Video" to start rendering

### 4. **Video Rendering**
- Watch real-time progress updates
- View detailed logs of the rendering process
- Download your completed video

## 🎨 Design System

### Color Palette
- **Primary**: Purple (#8b5cf6) to Pink (#ec4899) gradients
- **Secondary**: Slate (#0f0f23) to Purple (#1a1a2e) backgrounds
- **Accent**: Emerald (#10b981) for success states
- **Error**: Red (#ef4444) for error states

### Typography
- **Primary Font**: Inter (Google Fonts)
- **Hierarchy**: 7xl → 3xl → xl → lg → base → sm
- **Weights**: 300, 400, 500, 600, 700, 800, 900

### Components
- **Buttons**: Gradient backgrounds with hover effects
- **Cards**: Glassmorphism with backdrop blur
- **Inputs**: Rounded with focus rings
- **Panels**: Status-aware with dynamic styling

## 📱 Responsive Design

- **Desktop**: Full 3-column layout with maximum width
- **Tablet**: Adjusted spacing and font sizes
- **Mobile**: Single column layout with touch-friendly elements

## ♿ Accessibility

- **Keyboard Navigation**: Full keyboard support
- **Screen Readers**: Proper ARIA labels and roles
- **Focus Management**: Visible focus indicators
- **Reduced Motion**: Respects user preferences

## 🔧 Customization

### Theme Customization
Edit `src/index.css` to modify:
- Color variables in `:root`
- Gradient definitions
- Animation timings
- Font families

### Component Styling
Each component accepts className props for custom styling:
```jsx
<Panel className="custom-styles" />
<ActionButton variant="custom" />
```

## 🚀 Performance

- **Code Splitting**: Automatic code splitting with Vite
- **Lazy Loading**: Components loaded on demand
- **Optimized Builds**: Minified and compressed production builds
- **Fast Refresh**: Instant updates during development

## 🐛 Troubleshooting

### Common Issues

**Monaco Editor not loading:**
- Check network connection
- Clear browser cache
- Restart development server

**Styling issues:**
- Ensure Tailwind CSS is properly configured
- Check for CSS conflicts
- Verify font loading

**API connection errors:**
- Verify backend server is running
- Check CORS configuration
- Review network tab in developer tools

## 📝 Development

### File Structure
```
src/
├── App.jsx          # Main application component
├── App.css          # Component-specific styles
├── index.css        # Global styles and utilities
├── main.jsx         # Application entry point
└── assets/          # Static assets
```

### Adding New Features
1. Create new components in `src/components/`
2. Add styles to appropriate CSS files
3. Update `App.jsx` to include new components
4. Test responsiveness and accessibility

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is part of Maestro Studio. See main project license for details.

---

**Made with ❤️ using React, Vite, and Tailwind CSS**
