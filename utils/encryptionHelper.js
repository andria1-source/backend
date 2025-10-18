const nacl = require('tweetnacl');
const util = require('tweetnacl-util');

class EncryptionHelper {
  static generateKey() {
    const key = nacl.randomBytes(nacl.secretbox.keyLength);
    return util.encodeBase64(key);
  }

  static encryptData(data, key) {
    try {
      const jsonData = typeof data === 'string' ? data : JSON.stringify(data);
      const keyBytes = util.decodeBase64(key);
      const nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
      
      const encrypted = nacl.secretbox(
        util.decodeUTF8(jsonData),
        nonce,
        keyBytes
      );
      
      return {
        encrypted: util.encodeBase64(encrypted),
        nonce: util.encodeBase64(nonce)
      };
    } catch (e) {
      console.error('❌ Encryption error:', e);
      return null;
    }
  }

  static decryptData(encryptedBlob, nonce, key) {
    try {
      const keyBytes = util.decodeBase64(key);
      const nonceBytes = util.decodeBase64(nonce);
      const encryptedBytes = util.decodeBase64(encryptedBlob);
      
      const decrypted = nacl.secretbox.open(
        encryptedBytes,
        nonceBytes,
        keyBytes
      );
      
      if (!decrypted) {
        throw new Error('Decryption failed');
      }
      
      return JSON.parse(util.encodeUTF8(decrypted));
    } catch (e) {
      console.error('❌ Decryption error:', e);
      return null;
    }
  }
}

module.exports = EncryptionHelper;