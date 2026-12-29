let _importingImage = false;
let restore = null;

export const isImportingImage = () => _importingImage;
export const isLoadingImage = () => _importingImage && !restore;

export const setImportingImage = newImporting => {
    restore = null;
    _importingImage = newImporting;
};

export const beginRestore = () => {
    const finish = () => {
        if (restore !== finish) return false;
        setImportingImage(false);
        return true;
    };
    _importingImage = true;
    restore = finish;
    return finish;
};
