/**
 * Convertit un fichier image en Data URL (base64) redimensionné et compressé.
 * Objectif : rester largement sous la limite de 1 Mo par document Firestore.
 *
 * @param {File|Blob} file  fichier image
 * @param {number} maxDim   dimension max (px) du plus grand côté
 * @param {number} quality  qualité JPEG (0–1)
 * @returns {Promise<string>} data URL "data:image/jpeg;base64,..."
 */
export function fileToCompressedDataURL(file, maxDim = 1000, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Lecture du fichier impossible'))
    reader.onload = () => {
      const img = new window.Image()
      img.onerror = () => reject(new Error('Image invalide'))
      img.onload = () => {
        let { width, height } = img
        if (width >= height && width > maxDim) {
          height = Math.round((height * maxDim) / width); width = maxDim
        } else if (height > width && height > maxDim) {
          width = Math.round((width * maxDim) / height); height = maxDim
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}
